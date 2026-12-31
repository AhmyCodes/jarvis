import { appointmentChange, plan, compare } from "./appointments.ts";
import { Store } from "./store.ts";
type Task = Record<string, any>;
const help =
  "Try /appointment dentist | weekdays after 3, /outcome refund | money received, /context ID, /note ID details, /wait ID 24h reason, /offer ID details, /confirm ID evidence or /rehearse ID busy|offer|confirmed. No calls or bookings.";
function event(
  s: Store,
  id: number,
  source: string,
  kind: string,
  detail: string,
) {
  const inserted = s.run(
    "insert into outcome_events(task,at,source,kind,detail) values(?,?,?,?,?)",
    id,
    Date.now(),
    source,
    kind,
    detail,
  );
  s.log(source, "#" + id, kind);
  return Number(inserted.lastInsertRowid);
}
function atomic(s: Store, fn: () => string) {
  s.db.exec("begin immediate");
  try {
    const result = fn();
    s.db.exec("commit");
    return result;
  } catch (e) {
    s.db.exec("rollback");
    throw e;
  }
}
export function review(s: Store, t: Task) {
  return atomic(s, () => {
    const message = "Follow-up due. Check for a reply or record the next step.";
    const r = s.run(
      "update tasks set status='blocked',due=null,last=?,progress=?,blocker='Awaiting owner review' where id=? and status='scheduled' and due=?",
      Date.now(),
      message,
      t.id,
      t.due,
    );
    if (!r.changes) return "";
    const eventId = event(s, t.id, "scheduler", "review due", message);
    s.run(
      "insert into outbox(event,task,created,state) values(?,?,?,'pending')",
      eventId,
      t.id,
      Date.now(),
    );
    return "Follow-up due · #" + t.id + " " + t.objective + "\n" + message;
  });
}
export function outcome(
  s: Store,
  q: string,
  source: string,
): string | undefined {
  const create = q.match(
    /^(appointment|outcome|book(?: me)?(?: an?)? appointment(?: with| for)?|schedule(?: me)?(?: an?)? appointment(?: with| for)?)\s+(.+)$/i,
  );
  if (create) {
    const [objective, ...rest] = create[2].split("|").map((v) => v.trim());
    const appointment = create[1].toLowerCase() !== "outcome";
    const title = (appointment ? "Appointment · " : "") + objective;
    const criteria = rest.join(" · ");
    if (!objective || !criteria) return help;
    const existing = s
      .tasks()
      .find(
        (t) =>
          t.context === "outcome" &&
          t.objective.toLowerCase() === title.toLowerCase() &&
          !["completed", "cancelled"].includes(t.status),
      );
    if (existing)
      return (
        "Already tracking #" +
        existing.id +
        ". Use /note " +
        existing.id +
        " to add context."
      );
    return atomic(s, () => {
      const id = Number(s.add(title, "outcome"));
      s.run(
        "update tasks set criteria=?,permission='draft only',progress='Review constraints and prepare next step' where id=?",
        criteria,
        id,
      );
      event(s, id, source, "opened", criteria);
      return (
        "Tracking #" +
        id +
        " · " +
        title +
        "\n" +
        criteria +
        "\nNo contact made. Try /context " +
        id +
        " or /wait " +
        id +
        " 24h check for a reply."
      );
    });
  }
  const match = q.match(
    /^(rules|slot|callback|context|note|wait|offer|confirm|rehearse|pause|resume|cancel|complete) (?:task )?#?(\d+)(?:\s+(.+))?$/i,
  );
  if (!match)
    return /^(rules|slot|callback|appointment|outcome|book\b|schedule .*appointment|context|note|wait|offer|confirm|rehearse|call\b|dial\b)/i.test(
      q,
    )
      ? help
      : undefined;
  const op = match[1].toLowerCase(),
    id = Number(match[2]),
    detail = match[3]?.trim() || "";
  const t = s.rows(
    "select * from tasks where id=? and context='outcome'",
    id,
  )[0];
  if (!t)
    return ["pause", "resume", "cancel", "complete"].includes(op)
      ? undefined
      : "No matching outcome.";
  const events = s.rows(
    "select * from outcome_events where task=? order by id",
    id,
  );
  const current = plan(s, id);
  const summary = [
    "#" + id + " " + t.objective + " · " + t.status,
    "Criteria · " + t.criteria,
    t.progress,
    current.rules ? "Rules · " + JSON.stringify(current.rules) : "",
    current.slots.length ? "Owner offers · " + compare(current) : "",
    t.due ? "Review " + new Date(t.due).toISOString() : "",
    ...events
      .slice(-10)
      .map(
        (e) => new Date(e.at).toISOString() + " · " + e.kind + " · " + e.detail,
      ),
  ]
    .filter(Boolean)
    .join("\n");
  if (op === "context") return summary;
  if (["completed", "cancelled"].includes(t.status)) return "Closed outcome.";
  if (op === "resume" && t.status !== "paused") return "Already running.";
  if (t.status === "paused" && !["resume", "cancel", "context"].includes(op))
    return "Resume this outcome first.";
  if (op === "complete" || (op === "confirm" && !detail))
    return (
      "Evidence required. Use /confirm " +
      id +
      " with the actual confirmation details."
    );
  if (["rules", "slot", "callback"].includes(op)) {
    if (!t.objective.startsWith("Appointment · "))
      return "Use an appointment task.";
    if (op === "callback" && s.paused) return "Paused";
    if (op === "callback" && source !== "dashboard")
      return "Simulations are dashboard-only.";
    const change = appointmentChange(s, id, op, detail);
    if (!change.save) return change.message;
    return atomic(s, () => {
      change.save!();
      if (change.offer)
        s.run(
          "update tasks set status='blocked',blocker='Decision needed',progress='Structured offer for review',due=null where id=?",
          id,
        );
      event(
        s,
        id,
        source,
        op,
        op === "callback" ? detail + " · " + change.message : detail,
      );
      return change.message;
    });
  }
  if (op === "rehearse") {
    const script =
      "Simulation only. No contact made.\nOpening draft · “Hi, I’m an AI assistant calling on behalf of the person requesting an appointment. Is it okay to continue?”\nPrivate brief · " +
      summary;
    const branch: Record<string, string> = {
      busy: "No answer. Suggest another review in 24 hours.",
      offer:
        "Ask for the date, local time, location and fees. Take the offer back for approval.",
      confirmed:
        "Read back the slot and request written confirmation. This simulation cannot close the task.",
    };
    return Object.hasOwn(branch, detail)
      ? script + "\n" + branch[detail]
      : help;
  }
  let { status, due, progress, blocker } = t;
  if (op === "wait") {
    const w = detail.match(/^(\d{1,4})(m|h|d) (.+)$/i);
    if (!w || !+w[1]) return help;
    const minutes =
      +w[1] *
      ({ m: 1, h: 60, d: 1440 } as Record<string, number>)[w[2].toLowerCase()];
    if (minutes > 525600) return "Review must be within 365 days.";
    due = Date.now() + minutes * 60000;
    status = "scheduled";
    blocker = "";
    progress = "Waiting · " + w[3];
  } else if (op === "offer") {
    if (!detail) return help;
    status = "blocked";
    blocker = "Decision needed";
    progress = "Offer · " + detail;
    due = null;
  } else if (op === "confirm") {
    if (source !== "dashboard")
      return "Confirm with evidence in the dashboard.";
    status = "completed";
    progress = "Owner confirmed · " + detail;
    due = null;
    blocker = "";
  } else if (op === "pause") status = "paused";
  else if (op === "resume")
    status = due ? "scheduled" : blocker ? "blocked" : "active";
  else if (op === "cancel") {
    status = "cancelled";
    due = null;
    blocker = "";
    progress = "Cancelled";
  } else if (!detail) return help;
  return atomic(s, () => {
    if (op === "offer") s.set("plan:" + id, { rules: current.rules });
    s.run(
      "update tasks set status=?,due=?,progress=?,blocker=? where id=?",
      status,
      due,
      progress,
      blocker,
      id,
    );
    event(s, id, source, op, detail || status);
    return (
      "#" +
      id +
      " · " +
      status +
      " · " +
      (op === "note" ? "Context saved" : progress) +
      (due ? " · Review " + new Date(due).toISOString() : "")
    );
  });
}
