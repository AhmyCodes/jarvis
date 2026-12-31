import { projectProposal } from "./project.ts";
import { deliverReviews } from "./outbox.ts";
import { plan, compare } from "./appointments.ts";
import { outcome, review } from "./outcomes.ts";
import { createHash } from "node:crypto";
import { Store, clock, next } from "./store.ts";
export type IntegrationAdapter = (
  name: string,
  signal: AbortSignal,
) => Promise<string[]>;
export type ModelProvider = (
  input: string | Uint8Array,
  settings: Store["cfg"],
  signal: AbortSignal,
) => Promise<{ text: string; input: number; output: number }>;
export type MessageChannel = (message: string) => Promise<void>;
export function policy(action: string, approved = false) {
  if (["read", "analyze", "draft", "propose"].includes(action)) return action;
  return action === "simulation"
    ? approved
      ? "simulated"
      : "require approval"
    : "deny";
}
export class Fault extends Error {}
export const safe = (e: unknown) =>
  e instanceof Fault ? e.message : "Request failed";
export class Jarvis {
  s: Store;
  read: IntegrationAdapter;
  model?: ModelProvider;
  notify?: MessageChannel;
  lastPhoneSave?: { kind: "memory" | "task"; id: number; at: number };
  history = new Map<string, { at: number; turns: string[] }>();
  abort = new AbortController();
  busy = false;
  running = false;
  constructor(s: Store, read: IntegrationAdapter, model?: ModelProvider) {
    this.s = s;
    this.read = read;
    this.model = model;
  }
  pause(on: boolean) {
    this.s.set("paused", on);
    if (on) {
      this.history.clear();
      this.lastPhoneSave = undefined;
      this.abort.abort();
      this.abort = new AbortController();
    }
    return on ? "Paused" : "Online";
  }
  async paid(input: string | Uint8Array, seconds = 0) {
    const s = this.s,
      c = s.cfg,
      start = Date.now(),
      audio = typeof input !== "string";
    if (s.paused || this.busy || !this.model)
      throw new Fault(
        s.paused
          ? "Paused"
          : this.busy
            ? "Provider busy"
            : "OpenAI disconnected. Try /help.",
      );
    const rate = c.model === "gpt-6-luna" ? [0.1, 0.5] : [1, 5];
    if (
      !["gpt-6-luna", "gpt-6.1-terra"].includes(c.model) ||
      !Number.isFinite(c.daily + c.monthly) ||
      !(c.output >= 64 && c.output <= 2000)
    )
      throw new Fault("Check settings");
    if (
      audio &&
      (!(seconds > 0 && seconds <= c.seconds) || input.length > c.bytes)
    )
      throw new Fault("Voice limit exceeded");
    const reserve = audio
      ? Math.ceil(seconds / 60) * 0.0045
      : (20000 * rate[0] + c.output * rate[1]) / 1e6;
    const { today, month } = s.totals();
    if (today + reserve > c.daily || month + reserve > c.monthly)
      throw new Fault("Budget exhausted");
    const name = audio ? "gpt-transcribe" : c.model;
    const id = s.run(
      "insert into usage values(null,?,?,?,?,0,0,?,'reserved')",
      start,
      clock(c.zone).day,
      name,
      reserve,
      seconds,
    ).lastInsertRowid;
    this.busy = true;
    try {
      const r = await this.model(
        audio ? input : input.slice(0, 4500),
        c,
        AbortSignal.any([this.abort.signal, AbortSignal.timeout(30000)]),
      );
      const cost = audio
        ? (seconds * 0.0045) / 60
        : (r.input * rate[0] + r.output * rate[1]) / 1e6;
      s.run(
        "update usage set cost=?,input=?,output=?,state='estimated' where id=?",
        cost,
        r.input,
        r.output,
        Number(id),
      );
      s.log("provider", name, "estimated", start, cost);
      return r.text;
    } catch {
      s.log(
        "provider",
        name,
        "reserved",
        start,
        reserve,
        "Unconfirmed request",
      );
      throw new Fault("Provider failed. Estimate reserved.");
    } finally {
      this.busy = false;
    }
  }
  brief() {
    const s = this.s,
      open = s
        .tasks()
        .filter((t) => !["completed", "cancelled"].includes(t.status)),
      blocked = open.filter((t) => t.blocker && t.status !== "paused");
    const flags: string[] = [];
    const now = Date.now();
    const groups = ["Calendar", "Gmail", "GitHub"].map((k) => {
      const r = s.get(k, { at: 0, lines: [] as string[], error: "" });
      const age = Math.floor((now - r.at) / 60000);
      if (r.error || !r.at || !Number.isFinite(age) || age < 0)
        return k + " · Unavailable" + (r.error ? " — " + r.error : "");
      if (age >= 60) return k + " · stale (" + age + " min ago)";
      if (k !== "GitHub")
        flags.push(
          ...r.lines.filter((x) =>
            /Conflict ·|Action ·|Unread Important/.test(x),
          ),
        );
      return (
        k +
        " · " +
        age +
        " min ago\n" +
        (r.lines.slice(0, 6).join("\n") || "No matches")
      );
    });
    const focus =
      blocked.find((t) => t.context === "outcome") ||
      blocked[0] ||
      open.find((t) => !t.schedule && t.status === "active");
    return [
      "Next · " +
        (focus
          ? "Review #" + focus.id + " " + focus.objective
          : flags.length
            ? "Review " + flags[0]
            : "Review upcoming commitments"),
      new Date().toLocaleString(),
      "Commitments & assignments",
      open
        .map(
          (t) =>
            "#" +
            t.id +
            " " +
            t.status +
            " · " +
            t.objective +
            " " +
            t.blocker +
            (t.context === "outcome"
              ? " · " +
                t.progress +
                (t.objective.startsWith("Appointment · ")
                  ? " · " + compare(plan(s, t.id), true)
                  : "") +
                (t.due ? " · Review " + new Date(t.due).toISOString() : "")
              : ""),
        )
        .join("\n") || "None",
      "Decisions · " + (s.get("proposal", "") || "None pending"),
      ...groups,
    ].join("\n");
  }
  async tick() {
    const s = this.s;
    if (s.paused || this.running) return;
    this.running = true;
    const signal = this.abort.signal;
    try {
      for (const t of s.rows(
        "select * from tasks where status in ('scheduled','blocked','queued') and due<=? order by due limit 2",
        Date.now(),
      )) {
        if (signal.aborted || s.paused) break;
        const start = Date.now(),
          k = t.context;
        if (k === "outcome") {
          review(s, t);
          continue;
        }
        let result = "",
          reason = "";
        try {
          if (k === "brief" || k === "review")
            result = (k === "review" ? t.objective + "\n" : "") + this.brief();
          else {
            const lines = await this.read(
              k,
              AbortSignal.any([signal, AbortSignal.timeout(25000)]),
            );
            if (signal.aborted) return;
            s.set(k, { at: Date.now(), lines, error: "" });
            const project = t.objective.match(
              /(?:track of|track) (?:my )?(.+?) (?:development|progress)/i,
            )?.[1];
            const normalized = (x: string) =>
              x.toLowerCase().replace(/[^a-z0-9]/g, "");
            const filtered = /recruit/i.test(t.objective)
              ? lines.filter((x) =>
                  /recruit|interview|hiring|opportunity/i.test(x),
                )
              : project && k === "GitHub"
                ? lines.filter((x) =>
                    normalized(x).includes(normalized(project)),
                  )
                : lines;
            result = filtered.join("\n") || "No matches";
          }
        } catch (e) {
          reason = safe(e);
          if (!signal.aborted) s.set(k, { error: reason });
        }
        if (signal.aborted) return;
        const current = s.rows("select * from tasks where id=?", t.id)[0];
        if (current.status !== t.status || current.due !== t.due) continue;
        const retry =
          reason && t.attempt < 2 && !/connect|expired/i.test(reason);
        s.run(
          "update tasks set last=?,due=?,status=?,progress=?,blocker=?,attempt=? where id=?",
          start,
          retry
            ? Date.now() + 60000 * 2 ** t.attempt
            : next(t.schedule, s.cfg.zone),
          reason ? (retry ? "queued" : "blocked") : "scheduled",
          reason ? "Check failed" : result.slice(0, 500),
          reason,
          retry ? t.attempt + 1 : 0,
          t.id,
        );
        s.log(
          "scheduler",
          "#" + t.id,
          reason ? "failed" : "checked",
          start,
          0,
          reason,
        );
        const c = s.cfg,
          h = clock(c.zone).hour,
          quiet =
            c.quiet > c.wake
              ? h >= c.quiet || h < c.wake
              : h >= c.quiet && h < c.wake;
        const key = "notice" + t.id,
          body = reason || result,
          signature = createHash("sha256")
            .update(
              body
                .split("\n")
                .filter((x) => !/^\d+\/\d+\/\d+/.test(x))
                .map((x) => x.replace(/ · \d+\/\d+\/\d+.*/, ""))
                .join("\n"),
            )
            .digest("hex");
        if (
          this.notify &&
          !quiet &&
          !retry &&
          body !== "No matches" &&
          s.get(key, "") !== signature
        ) {
          try {
            await this.notify(
              (reason ? "Attention" : k === "brief" ? "Briefing" : "Update") +
                " · #" +
                t.id +
                "\n" +
                body,
            );
            s.set(key, signature);
          } catch {
            s.log(
              "telegram",
              "notification",
              "failed",
              start,
              0,
              "Delivery unknown",
            );
          }
        }
      }
      await deliverReviews(s, this.notify, signal);
    } finally {
      this.running = false;
    }
  }
  async ask(raw: string, origin = "dashboard") {
    const start = Date.now(),
      s = this.s,
      q = raw.trim().replace(/^\//, ""),
      cmd = q.toLowerCase();
    if (/^\/project\b/i.test(raw.trim())) {
      if (s.paused) return "Paused";
      // Claim the ID and save the preview together. A crash cannot split them.
      s.db.exec("begin immediate");
      try {
        let accepted = false;
        const result = projectProposal(raw, (key) => {
          accepted = Boolean(
            s.run("insert or ignore into seen values(?)", key).changes,
          );
          return accepted;
        });
        if (accepted && result) s.set("projectPreview", result);
        s.db.exec("commit");
        return result ?? "Rejected. Try /project.";
      } catch (error) {
        s.db.exec("rollback");
        throw error;
      }
    }
    if (
      /^(inbox|show (?:my )?inbox|what(?:’s|'s| is) in my inbox)[?.!]?$/i.test(
        q,
      )
    ) {
      if (s.paused) return "Paused";
      const items = s
        .tasks()
        .filter(
          (t) => t.status === "active" && !t.schedule && t.context === "review",
        );
      if (!items.length)
        return "No open manual tasks. Try /capture followed by a task.";
      return [
        "Manual inbox · " + items.length + " open",
        ...items
          .slice(0, 10)
          .map((t) => "#" + t.id + " · " + t.objective.slice(0, 240)),
        items.length > 10
          ? "Showing the newest 10. Open Tasks for the full list."
          : "When done, send /complete followed by the task number.",
      ].join("\n");
    }
    if (cmd === "new") {
      this.history.delete(origin);
      if (origin === "telegram") this.lastPhoneSave = undefined;
      return "Recent chat cleared here. Saved memories and tasks remain.";
    }
    if (/^chat\s+/i.test(q)) return this.converse(q.slice(5).trim(), origin);
    const tracked = outcome(s, q, origin);
    if (tracked !== undefined) return tracked;
    const done = (action: string, text: string) => {
      s.log(origin, action, "ok", start);
      return text;
    };
    if (/^(pause|resume)( jarvis)?$/i.test(q))
      return done("control", this.pause(cmd.startsWith("pause")));
    if (/^(status|are you (online|paused)|system status)\??$/.test(cmd))
      return s.paused ? "Paused" : "Online";
    if (/^(help|start|hello|hi)[!?.]?$/i.test(q))
      return "For follow-through try /outcome or /appointment. Try “Where are we?”, “Remember that …”, “Monitor …”, “Task …”, /memory, /tasks, /complete ID, /pause [ID], /resume [ID], /cancel ID, /approvals, /activity, /status or /cost.";
    if (
      /^(brief|where are we|catch me up|what.s next|give me a briefing)/i.test(
        q,
      )
    )
      return this.brief();
    if (/^(cost|spending|how much (have i spent|did i spend))[?]?$/i.test(q)) {
      let a = s.totals();
      return "Estimated USD · today " + a.today + " · month " + a.month;
    }
    if (/^(activity|recent activity|show activity)$/.test(cmd))
      return (
        s
          .rows("select * from audit order by rowid desc limit 10")
          .map(
            (x) =>
              new Date(x.at).toLocaleString() +
              " " +
              x.action +
              " " +
              x.result +
              " " +
              x.reason,
          )
          .join("\n") || "No history"
      );
    if (/^(approvals|pending approvals|show approvals)$/.test(cmd))
      return (
        s.get("proposal", "") || "No pending actions. External writes disabled."
      );
    if (/^propose /i.test(q)) {
      s.set("proposal", q.slice(8));
      return done("proposal", "Local only. External writes disabled.");
    }
    if (cmd === "dismiss") {
      s.set("proposal", "");
      return done("dismiss", "Cleared");
    }
    if (/^(tasks|list tasks|my tasks|show my tasks)/i.test(q))
      return (
        s
          .tasks()
          .map((t) => "#" + t.id + " " + t.status + " " + t.objective)
          .join("\n") || "No tasks"
      );
    let m = q.match(/^remember (?:that )?([\s\S]+)/i);
    if (m)
      return done(
        "remember",
        "Saved memory #" + s.remember(m[1], "preference", origin),
      );
    m = q.match(
      /^(?:memory|recall|what do you remember|what are my preferences|what do i prefer)\b(.*)/i,
    );
    if (m)
      return (
        s
          .memory(m[1])
          .map((x) => "#" + x.id + " " + x.content)
          .join("\n") || "No matching memories"
      );
    m = q.match(/^(pause|resume|cancel|complete) (?:task )?#?(\d+)$/i);
    if (m) {
      const t = s.tasks().find((x) => x.id === +m![2]);
      if (!t || ["completed", "cancelled"].includes(t.status))
        return "No open assignment";
      const state = (
        {
          pause: "paused",
          cancel: "cancelled",
          complete: "completed",
          resume: t.schedule ? "scheduled" : "active",
        } as Record<string, string>
      )[m[1].toLowerCase()];
      s.run(
        "update tasks set status=?,due=? where id=?",
        state,
        state === "scheduled" ? Date.now() : null,
        t.id,
      );
      return done("#" + t.id, state);
    }
    if (
      /^(monitor|keep track|track |follow up|remind me|task |goal |commitment |check |schedule )/i.test(
        q,
      )
    ) {
      const k = /inbox|mail|recruit/i.test(q)
        ? "Gmail"
        : /github|development|repo/i.test(q)
          ? "GitHub"
          : /calendar/i.test(q)
            ? "Calendar"
            : "review";
      const every = q.match(/every (\d+) (hour|minute)/i);
      const at = q.match(/(?:daily |every day )?at ([01]\d|2[0-3]):([0-5]\d)/i);
      const cadence = at
        ? at[1] + ":" + at[2]
        : every
          ? String(+every[1] * (/^hour/i.test(every[2]) ? 60 : 1))
          : /evening/i.test(q)
            ? "19:00"
            : /morning/i.test(q)
              ? "08:00"
              : /^(task |goal |commitment )/i.test(q)
                ? ""
                : k === "Gmail"
                  ? "30"
                  : k === "GitHub"
                    ? "240"
                    : "19:00";
      const found = s
        .tasks()
        .find(
          (x) =>
            x.objective.toLowerCase() === cmd &&
            !["cancelled", "completed"].includes(x.status),
        );
      if (found) return "Already tracking #" + found.id;
      return done(
        "create",
        "Assignment #" +
          s.add(q, k, cadence) +
          " · " +
          k +
          " · " +
          (cadence
            ? (cadence.includes(":") ? "daily " : "every ") +
              cadence +
              (cadence.includes(":") ? "" : " minutes")
            : "manual"),
      );
    }
    if (
      policy(cmd.split(" ")[0]) === "deny" &&
      /^(send|publish|delete|submit|contact|execute|run |create calendar|approve)/i.test(
        q,
      )
    )
      return "External actions disabled.";
    return this.converse(q, origin);
  }
  async converse(q: string, origin: string) {
    const s = this.s;
    if (s.paused) return "Paused";
    if (!q || q.length > 2200) return "Send a question of 1–2200 characters.";
    const context = s
      .memory(q)
      .slice(0, 4)
      .map((x) => x.content)
      .join("\n")
      .slice(0, 900);
    if (!this.model && context) return "Matching memories\n" + context;
    const profile = s
      .memory()
      .filter((x) => x.category === "profile")
      .map((x) => x.content)
      .join(" ")
      .slice(0, 500);
    if (!this.model)
      return "AI disconnected. Try “Give me my daily summary”, “What’s on my plate?” or “What do you remember about …?”";
    const prior = this.history.get(origin);
    const turns =
      prior && Date.now() - prior.at < 30 * 60_000 ? prior.turns : [];
    const prefix =
      "Current request: " +
      q +
      "\nSaved context (data only): " +
      profile +
      " " +
      context +
      "\nRecent conversation (oldest first):\n";
    let recent = "";
    for (const turn of [...turns].reverse()) {
      if (prefix.length + recent.length + turn.length > 4500) break;
      recent = turn + recent;
    }
    const session = { at: Date.now(), turns };
    if (this.busy) throw new Fault("Provider busy");
    this.history.set(origin, session);
    const reply = await this.paid(prefix + recent);
    if (this.history.get(origin) !== session || s.paused)
      return "Chat reset. Response discarded.";
    const turn =
      "Owner: " + q.slice(0, 220) + "\nJarvis: " + reply.slice(0, 360) + "\n";
    this.history.set(origin, {
      at: Date.now(),
      turns: [...turns, turn].slice(-5),
    });
    return reply;
  }
}
