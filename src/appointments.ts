import type { Store } from "./store.ts";
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type Rules = {
  excluded?: string[];
  after: string;
  zone: string;
  pickup: "same" | "any";
  limit: number | null;
};
type Slot = {
  at: string;
  zone: string;
  pickup: "yes" | "no" | "?";
  fee: number | null;
};
type Plan = { rules?: Rules; slots?: Slot[] };
export function plan(s: Store, id: number) {
  const { slot, slots, rules } = s.get<Plan & { slot?: Slot }>(
    "plan:" + id,
    {},
  );
  return { rules, slots: slots ?? (slot ? [slot] : []) };
}
function money(x: string) {
  if (x === "?") return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(x)) throw Error();
  return Number(x);
}
function zone(x: string) {
  if (!/^[A-Za-z][A-Za-z0-9_+/-]*$/.test(x)) throw Error();
  new Intl.DateTimeFormat("en", { timeZone: x });
  return x;
}
function parseRules(value: string, previous?: Rules): Rules {
  const [after, z, pickup, limit, off, ...extra] = value.split(/\s+/);
  const excluded =
    off === undefined
      ? (previous?.excluded ?? [])
      : off === "none"
        ? []
        : off.split(",");
  if (
    excluded.some((d) => !days.includes(d)) ||
    new Set(excluded).size !== excluded.length
  )
    throw Error();
  if (
    extra.length ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(after) ||
    (pickup !== "same" && pickup !== "any") ||
    limit === "?"
  )
    throw Error();
  return {
    excluded,
    after,
    zone: zone(z),
    pickup,
    limit: limit === "any" ? null : money(limit),
  };
}
function moment(at: string, z: string) {
  return Temporal.ZonedDateTime.from(at + "[" + z + "]", {
    disambiguation: "reject",
    overflow: "reject",
  });
}
function parseSlot(value: string): Slot {
  const [at, z, pickup, fee, ...extra] = value.split(/\s+/);
  if (
    extra.length ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at) ||
    (pickup !== "yes" && pickup !== "no" && pickup !== "?")
  )
    throw Error();
  moment(at, zone(z));
  return { at, zone: z, pickup, fee: money(fee) };
}
function assess(o: Slot, r?: Rules) {
  const instant = moment(o.at, o.zone);
  const local = instant.withTimeZone(r?.zone ?? o.zone);
  const day = days[local.dayOfWeek - 1];
  const time = local.toPlainTime().toString().slice(0, 5);
  const when =
    day +
    " " +
    local.toPlainDate().toString() +
    " " +
    time +
    " " +
    (r?.zone ?? o.zone);
  const conflicts: string[] = [];
  let question = "";
  if (r) {
    if (r.excluded?.includes(day)) conflicts.push(day + " excluded");
    if (time <= r.after) conflicts.push(time + " is not after " + r.after);
    if (r.pickup === "same") {
      if (o.pickup === "no") conflicts.push("pickup is later");
      if (o.pickup === "?") {
        question = "Can you confirm same-day pickup?";
      }
    }
    if (r.limit !== null) {
      if (o.fee === null) {
        question ||= "What is the total fee?";
      } else if (o.fee > r.limit)
        conflicts.push("fee $" + o.fee + " exceeds $" + r.limit);
    }
  }
  const rank = conflicts.length ? 2 : !r || question ? 1 : 0;
  const facts = [
    o.fee === null ? "fee unknown" : "$" + o.fee,
    o.pickup === "?" ? "pickup unknown" : "same-day pickup " + o.pickup,
  ];
  const label = [
    ["Compatible", "Unknown", "Conflict"][rank],
    ...conflicts,
    when,
    ...facts,
  ].join(" · ");
  return { rank, when, label, question, ms: instant.epochMilliseconds };
}

export function reviewOffers({ rules, slots = [] }: Plan) {
  const rows = slots
    .map((o) => assess(o, rules))
    .sort((a, b) => a.rank - b.rank || a.ms - b.ms);
  const first = rows[0];
  if (!first)
    return { lines: [], next: rules ? "Waiting for a structured offer." : "" };
  const lines = rows.map(
    (row, i) => (!i && !row.rank ? "Best fit · " : "") + row.label,
  );
  const next = !rules
    ? "Set your rules to compare offers."
    : !first.rank
      ? "Review notes and confirm availability before accepting."
      : first.question
        ? "Draft · For " + first.when + " — " + first.question
        : "Request another time or review your rules.";
  return { lines, next };
}

export function compare(p: Plan, brief = false) {
  const { lines, next } = reviewOffers(p);
  return [...(brief ? lines.slice(0, 1) : lines), next]
    .filter(Boolean)
    .join(brief ? " · " : "\n");
}
type Session = {
  state: "pending" | "granted" | "held" | "closed";
  count: number;
};
type Change = { message: string; save?: () => void; offer?: boolean };
export function appointmentChange(
  s: Store,
  id: number,
  op: string,
  value: string,
): Change {
  const p = plan(s, id);
  try {
    if (op === "rules" || op === "slot") {
      if (op === "rules") p.rules = parseRules(value, p.rules);
      else {
        const slot = parseSlot(value);
        const ms = moment(slot.at, slot.zone).epochMilliseconds;
        p.slots = p.slots.filter(
          (o) => moment(o.at, o.zone).epochMilliseconds !== ms,
        );
        p.slots.push(slot);
      }
      return {
        message: compare(p),
        offer: op === "slot",
        save: () => s.set("plan:" + id, p),
      };
    }
    const [attempt, event, action, ...args] = value.split(/\s+/);
    if (
      !attempt ||
      !event ||
      ![attempt, event].every((x) => /^[\w-]{1,48}$/.test(x))
    )
      throw Error();
    const key = "simulation:" + id + ":" + attempt,
      delivery = key + ":" + event;
    if (s.get(delivery, false))
      return { message: "Duplicate simulation event ignored." };
    const prev = s.get<Session | null>(key, null);
    if (prev?.state === "closed")
      return { message: "Simulation closed. Start a new attempt." };
    if (!prev && action !== "start")
      return { message: "Start this simulation first." };
    if (prev && action === "start")
      return { message: "Attempt already started." };
    if (action !== "offer" && args.length) throw Error();
    const session: Session = prev ?? { state: "pending", count: 0 };
    let message = "";
    if (action === "start")
      message = "Hello, I’m an AI assistant. Is it okay to continue?";
    else if (
      ["decline", "busy", "voicemail", "end", "unverified"].includes(action)
    ) {
      session.state = "closed";
      message =
        action === "decline"
          ? "Consent declined. Stop."
          : action === "end"
            ? "Call ended."
            : action + " · Stop. Owner review required.";
    } else if (action === "consent" && session.state === "pending") {
      session.state = "granted";
      message = "Consent granted. Ask for available times, pickup and fees.";
    } else if (action === "resume" && session.state === "held") {
      session.state = "granted";
      message = "Conversation resumed.";
    } else if (session.state !== "granted")
      return { message: "Consent required or conversation on hold." };
    else if (action === "hold" || action === "interrupt") {
      session.state = "held";
      message = "Stop speaking. Resume explicitly.";
    } else if (action === "offer")
      message = compare({ rules: p.rules, slots: [parseSlot(args.join(" "))] });
    else throw Error();
    if (++session.count >= 20) {
      session.state = "closed";
      message += " Attempt limit reached.";
    }
    return {
      message: "Simulation · " + attempt + " · " + message,
      save: () => {
        s.set(key, session);
        s.set(delivery, true);
      },
    };
  } catch {
    return {
      message:
        "Invalid input. Check weekdays (Mon,Tue or none), format, time zone, missing or repeated DST hour, pickup and fee.",
    };
  }
}
