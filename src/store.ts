import { DatabaseSync } from "node:sqlite";
export const defaults = {
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  daily: 0.5,
  monthly: 10,
  model: "gpt-6-luna",
  effort: "low",
  output: 600,
  seconds: 90,
  bytes: 3000000,
  quiet: 22,
  wake: 7,
};
export type Settings = typeof defaults;
export function clock(zone: string, t = Date.now()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(t)
      .map((x) => [x.type, x.value]),
  );
  return {
    day: p.year + "-" + p.month + "-" + p.day,
    hour: +p.hour,
    time: p.hour + ":" + p.minute,
  };
}
export function next(schedule: string, zone: string, now = Date.now()) {
  if (/^\d+$/.test(schedule) && +schedule >= 1 && +schedule <= 525600)
    return now + 60000 * +schedule;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(schedule))
    throw Error("Invalid schedule");
  const c = clock(zone, now),
    [h, m] = schedule.split(":").map(Number),
    delta = h * 60 + m - c.hour * 60 - Number(c.time.slice(3));
  let t =
    Math.floor(now / 60000) * 60000 +
    (delta > 0 ? delta : delta + 1440) * 60000;
  for (let i = 0; i < 3; i++) {
    const a = clock(zone, t);
    if (a.time === schedule) break;
    const d = h * 60 + m - a.hour * 60 - Number(a.time.slice(3));
    if (t + d * 60000 <= now || Math.abs(d) > 180) break;
    t += d * 60000;
  }
  return t;
}
export class Store {
  db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`pragma busy_timeout=3000;
 create table if not exists kv(k text primary key,v text);
 create virtual table if not exists memory using fts5(content,category,source unindexed,created unindexed,updated unindexed,expires unindexed,confirmed unindexed);
 create table if not exists tasks(id integer primary key,objective text,status text,created int,last int,due int,schedule text,context text,progress text,blocker text,criteria text,permission text,cost real,attempt int default 0);
 create table if not exists outcome_events(id integer primary key,task integer references tasks(id),at integer,source text,kind text,detail text);
 create table if not exists outbox(event integer primary key references outcome_events(id),task integer references tasks(id),created integer,state text,attempts integer default 0,retry integer default 0);
 create index if not exists outcome_history on outcome_events(task,id);
 create table if not exists audit(at int,origin text,action text,result text,ms int,cost real,reason text);
 create table if not exists usage(id integer primary key,at int,day text,model text,cost real,input int,output int,seconds int,state text);
 create table if not exists seen(id text primary key);`);
  }
  // Called only on the temporary restore copy while the service is stopped.
  keepLiveGuards(livePath: string) {
    this.run("attach database ? as live", livePath);
    this.db.exec(`begin;
 delete from main.usage;
 insert into main.usage select * from live.usage;
 insert or ignore into main.seen select * from live.seen;
 insert or replace into main.kv select * from live.kv where k in ('offset','settings','telegramLastReply','telegramVoice') or k glob 'offset:*';
 commit;`);
  }
  run(q: string, ...p: (string | number | null)[]) {
    return this.db.prepare(q).run(...p);
  }
  rows(q: string, ...p: (string | number | null)[]): Record<string, any>[] {
    return this.db.prepare(q).all(...p);
  }
  get<T>(k: string, fallback: T): T {
    let row = this.rows("select v from kv where k=?", k)[0];
    return row ? JSON.parse(row.v) : fallback;
  }
  set(k: string, v: unknown) {
    this.run("insert or replace into kv values(?,?)", k, JSON.stringify(v));
  }
  get cfg() {
    return this.get("settings", defaults);
  }
  get paused() {
    return this.get("paused", false);
  }
  remember(
    content: string,
    category = "preference",
    source = "dashboard",
    expires = 0,
  ) {
    let t = Date.now();
    return this.run(
      "insert into memory values(?,?,?,?,?,?,1)",
      content,
      category,
      source,
      t,
      t,
      expires,
    ).lastInsertRowid;
  }
  memory(q = "", all = false) {
    const words = q
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter(
        (w) =>
          ![
            "that",
            "what",
            "the",
            "are",
            "you",
            "my",
            "about",
            "how",
            "do",
            "i",
          ].includes(w.toLowerCase()),
      )
      .slice(0, 20);
    const term = words?.map((w) => '"' + w + '"*').join(" OR ");
    return this.rows(
      "select rowid id,* from memory where " +
        (all ? "1" : "(expires=0 or expires>" + Date.now() + ")") +
        (term ? " and memory match ? order by rank" : " order by rowid desc"),
      ...(term ? [term] : []),
    );
  }
  tasks() {
    return this.rows("select * from tasks order by id desc");
  }
  add(objective: string, context = "review", schedule = "") {
    return this.run(
      "insert into tasks values(null,?,?,?,?,?,?,?,?,?,?,?,?,0)",
      objective,
      schedule ? "scheduled" : "active",
      Date.now(),
      null,
      schedule ? next(schedule, this.cfg.zone) : null,
      schedule,
      context,
      "Pending review",
      "",
      schedule ? "Review until cancelled" : "Owner confirms completion",
      "read",
      0,
    ).lastInsertRowid;
  }
  log(
    origin: string,
    action: string,
    result: string,
    start = Date.now(),
    cost = 0,
    reason = "",
  ) {
    this.run(
      "insert into audit values(?,?,?,?,?,?,?)",
      Date.now(),
      origin,
      action,
      result,
      Date.now() - start,
      cost,
      reason,
    );
  }
  totals() {
    const { day } = clock(this.cfg.zone);
    return this.rows(
      "select coalesce(sum(case when day=? then cost else 0 end),0) today, coalesce(sum(cost),0) month from usage where substr(day,1,7)=?",
      day,
      day.slice(0, 7),
    )[0];
  }
}
