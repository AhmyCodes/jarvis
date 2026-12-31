import type { Store } from "./store.ts";
type Rules = {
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
type Plan = { rules?: Rules; slot?: Slot };
export function plan(s: Store, id: number) {
  return s.get<Plan>("plan:" + id, {});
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
function parseRules(value: string): Rules {
  const [after, z, pickup, limit, ...extra] = value.split(/\s+/);
  if (
    extra.length ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(after) ||
    (pickup !== "same" && pickup !== "any") ||
    limit === "?"
  )
    throw Error();
  return {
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
export function compare({ rules: r, slot: o }: Plan) {
  if (!o) return r ? "Waiting for a structured offer." : "";
  if (!r) return "Unknown · What time, pickup and fee rules apply?";
  const local = moment(o.at, o.zone).withTimeZone(r.zone);
  const time = local.toPlainTime().toString().slice(0, 5);
  const conflicts: string[] = [],
    questions: string[] = [];
  if (time <= r.after) conflicts.push(time + " is not after " + r.after);
  if (r.pickup === "same") {
    if (o.pickup === "no") conflicts.push("pickup is later");
    if (o.pickup === "?") questions.push("Can you confirm same-day pickup?");
  }
  if (r.limit !== null) {
    if (o.fee === null) questions.push("What is the total fee?");
    else if (o.fee > r.limit)
      conflicts.push("fee $" + o.fee + " exceeds $" + r.limit);
  }
  const state = conflicts.length
    ? "Conflict"
    : questions.length
      ? "Unknown"
      : "Compatible";
  return [
    state,
    ...conflicts,
    ...questions,
    local.toPlainDate().toString() + " " + time + " " + r.zone,
    ...(state === "Compatible"
      ? ["Structured checks passed. Review notes before accepting."]
      : []),
  ].join(" · ");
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
      if (op === "rules") p.rules = parseRules(value);
      else p.slot = parseSlot(value);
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
      message = compare({ ...p, slot: parseSlot(args.join(" ")) });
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
        "Invalid input. Check the format, time zone, missing or repeated DST hour, pickup and fee.",
    };
  }
}
