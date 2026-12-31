import { speechReady, transcribeLocal } from "./speech.ts";
import { pairTelegram } from "./pair.ts";
import { listenLocal } from "./companion.ts";
import { plan, reviewOffers } from "./appointments.ts";
import {
  readFileSync as read,
  writeFileSync as write,
  existsSync as exists,
  mkdirSync,
  copyFileSync,
  renameSync,
  statSync,
} from "node:fs";
import { homedir } from "node:os";
import { parseEnv } from "node:util";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { DatabaseSync, backup } from "node:sqlite";
import { Store, defaults, next, type Settings } from "./store.ts";
import { Jarvis, safe, Fault } from "./core.ts";
import { adapters, authorize, type Secrets } from "./read.ts";
import { provider, Telegram } from "./channel.ts";
process.umask(0o077);
const fixture = process.argv[2] === "fixture" && !!process.send;
const home = (fixture ? process.argv[3] : homedir()) + "/.jarvis/",
  db = home + "jarvis.db",
  cmd = process.argv[2];
let url = "http://localhost:3210";
mkdirSync(home, { recursive: true, mode: 0o700 });
const token = () => randomBytes(32).toString("hex");
if (!exists(home + "config")) write(home + "config", read(".env.example"));
if (statSync(home + "config").mode & 0o077)
  throw Error("Run chmod 600 ~/.jarvis/config");
const env = parseEnv(read(home + "config", "utf8")) as Secrets;
function key(name: string) {
  try {
    return execFileSync(
      "/usr/bin/security",
      ["find-generic-password", "-s", "JarvisLocal", "-a", name, "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
  } catch {
    return "";
  }
}
function secrets() {
  if (fixture) return;
  for (const k of [
    "GOOGLE_REFRESH",
    "OPENAI_API_KEY",
    "TELEGRAM_TOKEN",
    "GOOGLE_SECRET",
    "GH_READ_TOKEN",
  ])
    if (!env[k]) env[k] = key(k);
  if (!env.TELEGRAM_TOKEN && !env.OWNER_ID) {
    const pair = key("TELEGRAM_PAIR").match(
      /^([1-9]\d{4,15}:[\w-]{25,100}):([1-9]\d*):([1-9]\d*)$/,
    );
    if (pair) [, env.TELEGRAM_TOKEN, env.OWNER_ID, env.PAIR_OFFSET] = pair;
  }
}
const wait = (n: number) => new Promise((r) => setTimeout(r, n));
async function control(action: string) {
  const r = await fetch(url + "/api", {
    method: "POST",
    headers: {
      authorization: "Bearer " + read(home + "admin", "utf8"),
      "content-type": "application/json",
    },
    body: JSON.stringify({ action }),
    signal: AbortSignal.timeout(3000),
  });
  if (!r.ok) throw Error();
  return (await r.json()) as string;
}
async function online() {
  try {
    return await control("status");
  } catch {
    return "";
  }
}
async function start() {
  if (!(await online())) {
    const child = spawn(process.execPath, ["src/main.ts", "serve"], {
      stdio: "ignore",
      detached: true,
    });
    child.unref();
    for (let i = 0; i < 50 && !(await online()); i++) await wait(200);
    if (!(await online()))
      throw Error("Startup failed. Run npm run dev in foreground.");
  }
  console.log("JARVIS", await online(), url, "· npm run login opens dashboard");
}
function settings(o: Settings) {
  for (const k of Object.keys(defaults) as (keyof Settings)[])
    if (
      typeof defaults[k] === "number" &&
      (!Number.isFinite(o[k]) || Number(o[k]) < 0)
    )
      throw Error();
  if (
    !["gpt-6-luna", "gpt-6.1-terra"].includes(o.model) ||
    !["low", "medium"].includes(o.effort) ||
    o.output < 64 ||
    o.output > 2000 ||
    o.seconds > 300 ||
    o.bytes > 10000000 ||
    o.wake > 23 ||
    o.quiet > 23
  )
    throw Error();
  new Intl.DateTimeFormat("en", { timeZone: o.zone });
  return o;
}
function phoneState(db: DatabaseSync, configured: boolean) {
  function get(k: string) {
    const row = db.prepare("select v from kv where k=?").get(k);
    return row ? JSON.parse(String(row.v)) : undefined;
  }
  const lastPoll = Number(get("telegramLastPollAt") || 0);
  const lastReply = get("telegramLastReply");
  const state = !configured
    ? "Disconnected"
    : get("telegram") === "Connecting"
      ? "Connecting"
      : get("telegram") !== "Connected"
        ? "Poll failed"
        : Date.now() - lastPoll > 75000
          ? "Poll overdue"
          : "Connected";
  return {
    state,
    lastPoll: configured ? lastPoll : 0,
    reply: configured ? lastReply : undefined,
    voice: configured ? get("telegramVoice") : undefined,
    notifications: configured && env.TELEGRAM_NOTIFICATIONS === "yes",
  };
}
function serve() {
  const admin = token(),
    sessions = new Map<string, number>();
  let login = "",
    expires = 0;
  secrets();
  const s = new Store(db),
    j = new Jarvis(
      s,
      adapters(env),
      env.OPENAI_API_KEY ? provider(env.OPENAI_API_KEY) : undefined,
    );
  const tg =
    env.TELEGRAM_TOKEN && /^[1-9]\d+$/.test(env.OWNER_ID)
      ? new Telegram(j, env)
      : null;
  if (tg && !fixture && speechReady()) tg.localSpeech = transcribeLocal;
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    try {
      const path = req.url || "/";
      if (req.headers.host !== url.slice(7)) return res.writeHead(403).end();
      if (
        req.method === "GET" &&
        (path === "/" || /^\/assets\/[\w.-]+\.(js|css)$/.test(path))
      ) {
        res.setHeader(
          "Content-Type",
          path === "/"
            ? "text/html"
            : path.endsWith(".js")
              ? "text/javascript"
              : "text/css",
        );
        return res.end(read(path === "/" ? "dist/index.html" : "dist" + path));
      }
      const cli = req.headers.authorization === "Bearer " + admin;
      if (
        path !== "/api" ||
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json" ||
        (!cli && req.headers.origin !== url)
      )
        return res.writeHead(403).end();
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 24000) throw Error();
      }
      const { action, value, id } = JSON.parse(body);
      const send = (x: unknown) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(x));
      };
      if (cli && action === "login") {
        login = token();
        expires = Date.now() + 60000;
        return send(login);
      }
      if (
        action === "exchange" &&
        login &&
        login === value &&
        Date.now() < expires
      ) {
        login = "";
        for (const [k, t] of sessions) if (t < Date.now()) sessions.delete(k);
        const sid = token();
        sessions.set(sid, Date.now() + 43200000);
        res.setHeader(
          "Set-Cookie",
          "jarvis=" +
            sid +
            "; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200",
        );
        return send("ok");
      }
      if (
        !cli &&
        (sessions.get(
          req.headers.cookie?.match(/(?:^|; )jarvis=(\w+)/)?.[1] || "",
        ) || 0) < Date.now()
      )
        return res.writeHead(401).end();
      if (cli && action === "stop") {
        j.abort.abort();
        send("Stopped");
        setTimeout(() => process.exit(), 100);
        return;
      }
      if (action === "state")
        return send({
          paused: s.paused,
          phone: { ...phoneState(s.db, !!tg), localVoice: !!tg?.localSpeech },
          projectPreview: s.get("projectPreview", ""),
          brief: j.brief(),
          tasks: s.tasks().map((t) => {
            if (t.context !== "outcome") return t;
            const data = plan(s, t.id);
            return { ...t, plan: data, comparison: reviewOffers(data) };
          }),
          deliveries: s.rows(
            "select task,state,attempts,created from outbox order by event desc limit 50",
          ),
          events: s.rows("select * from outcome_events order by id desc"),
          memory: s.memory("", true),
          activity: s.rows("select * from audit order by rowid desc limit 150"),
          usage: s.rows("select * from usage order by id desc limit 60"),
          cost: s.totals(),
          settings: s.cfg,
          connections: Object.fromEntries(
            ["Telegram", "Gmail", "Calendar", "GitHub", "OpenAI"].map((k) => {
              const r = s.get<any>(k, {});
              return [
                k,
                k === "Telegram"
                  ? tg
                    ? phoneState(s.db, true).state
                    : "Disconnected"
                  : k === "OpenAI"
                    ? j.model
                      ? "Configured"
                      : "Disconnected"
                    : r.error ||
                      (r.at
                        ? "Checked " + new Date(r.at).toLocaleString()
                        : (k === "GitHub" ? env.GH_USER : env.GOOGLE_REFRESH)
                          ? "Awaiting check"
                          : "Disconnected"),
              ];
            }),
          ),
        });
      if (["pause", "resume", "status", "ask"].includes(action))
        return send(
          await j.ask(
            action === "ask" ? String(value) : action,
            cli ? "terminal" : "dashboard",
          ),
        );
      if (action === "delete" || action === "edit") j.history.clear();
      if (action === "delete") s.run("delete from memory where rowid=?", id);
      else if (
        action === "edit" &&
        value.content.trim() &&
        Number.isFinite(value.expires) &&
        value.expires >= 0
      )
        s.run(
          "update memory set content=?,category=?,expires=?,updated=? where rowid=?",
          value.content,
          value.category,
          value.expires,
          Date.now(),
          id,
        );
      else if (action === "settings") {
        settings(value);
        if (value.zone !== s.cfg.zone) {
          if (s.totals().month > 0)
            throw new Fault("Timezone locked during a billed month");
          for (const t of s
            .tasks()
            .filter((x) => x.due && x.context !== "outcome"))
            s.run(
              "update tasks set due=? where id=?",
              next(t.schedule, value.zone),
              t.id,
            );
        }
        s.set("settings", value);
      } else if (action === "schedule")
        s.run(
          "update tasks set schedule=?,due=?,status='scheduled',attempt=0 where id=? and context!='outcome' and status not in ('completed','cancelled')",
          value,
          next(value, s.cfg.zone),
          id,
        );
      else if (action === "check" && !s.paused) {
        s.run(
          "update tasks set due=? where id=? and context!='outcome' and status in ('scheduled','blocked','queued')",
          Date.now(),
          id,
        );
        void j.tick().catch(() => s.log("scheduler", "manual", "failed"));
      } else throw Error();
      s.log("dashboard", action, "ok");
      send("Updated");
    } catch (e) {
      res.writeHead(400).end(safe(e));
    }
  }).listen(fixture ? 0 : 3210, "127.0.0.1", () => {
    const addr = server.address();
    if (fixture && addr && typeof addr !== "string")
      url = "http://localhost:" + addr.port;
    if (!s.get("initialized", false)) {
      s.db.exec("begin");
      for (const [label, k, time] of [
        ["Morning briefing", "brief", "08:00"],
        ["Evening briefing", "brief", "19:00"],
        ["Important inbox", "Gmail", "30"],
        ["Repository activity", "GitHub", "240"],
        ["Upcoming events", "Calendar", "60"],
      ]) {
        const id = s.add(label, k, time);
        if (k === "GitHub" || (env.GOOGLE_REFRESH && k !== "brief"))
          s.run("update tasks set due=? where id=?", Date.now(), Number(id));
      }
      if (exists(home + "seed.json"))
        for (const x of JSON.parse(read(home + "seed.json", "utf8")))
          s.remember(x, "profile", "owner");
      s.set("initialized", true);
      s.db.exec("commit");
    }
    write(home + "admin", admin);
    if (!fixture && !(statSync(home).mode & 0o077))
      listenLocal(home + "companion.sock", j);
    if (tg) {
      s.set("telegram", "Connecting");
      if (env.TELEGRAM_NOTIFICATIONS === "yes") j.notify = (x) => tg.send(x);
      void tg.poll();
    }
    const tick = () =>
      j.tick().catch(() => s.log("scheduler", "cycle", "failed"));
    void tick();
    setInterval(tick, 15000);
    if (fixture) process.send?.(url);
    else console.log(url);
  });
}
async function main() {
  if (cmd === "serve" || fixture) return serve();
  if (cmd === "pair") {
    secrets();
    if (env.TELEGRAM_TOKEN || env.OWNER_ID || key("TELEGRAM_PAIR"))
      throw new Fault("Existing Telegram setup detected");
    await pairTelegram();
    if (!key("TELEGRAM_PAIR")) throw new Fault("Keychain verification failed");
    console.log("Paired locally. Restart Jarvis and send /status.");
    return;
  }
  if (cmd === "phone-status") {
    const d = new DatabaseSync(db, { readOnly: true });
    secrets();
    const phone = phoneState(d, Boolean(env.TELEGRAM_TOKEN && env.OWNER_ID));
    console.log(
      (await online()) || "Service offline",
      "· Telegram",
      phone.state,
    );
    if (phone.lastPoll)
      console.log("Last poll", new Date(phone.lastPoll).toISOString());
    if (phone.reply)
      console.log(
        "Last reply",
        phone.reply.state,
        new Date(phone.reply.at).toISOString(),
      );
    if (phone.voice)
      console.log(
        "Voice receipt",
        phone.voice.result,
        "· reply",
        phone.voice.reply,
        new Date(phone.voice.at).toISOString(),
      );
    else console.log("No voice receipt recorded since V0.9");
    console.log("Local voice files", speechReady() ? "ready" : "missing");
    const voice = d
      .prepare(
        "select at, state, seconds from usage where model='local-whisper' order by id desc limit 1",
      )
      .get();
    if (voice)
      console.log(
        "Last local voice",
        voice.state,
        voice.seconds,
        "seconds",
        new Date(Number(voice.at)).toISOString(),
      );
    console.log("Proactive notifications", phone.notifications ? "on" : "off");
    d.close();
    return;
  }
  if (cmd === "doctor") {
    secrets();
    console.log(
      process.version,
      process.arch,
      (await online()) || "Offline",
      defaults.zone,
    );
    for (const k of [
      "GH_USER",
      "GH_READ_TOKEN",
      "GOOGLE_ID",
      "GOOGLE_SECRET",
      "GOOGLE_REFRESH",
      "OWNER_ID",
      "TELEGRAM_TOKEN",
      "OPENAI_API_KEY",
    ])
      console.log(k, env[k] ? "configured" : "optional / missing");
    console.log("Use ~/.jarvis/config or Keychain. See docs/SETUP.md");
    return;
  }
  if (cmd === "google") {
    secrets();
    return authorize(env, (v) => {
      execFileSync("/usr/bin/security", ["-i"], {
        input:
          'add-generic-password -U -s JarvisLocal -a GOOGLE_REFRESH -w "' +
          v.replace(/[^a-zA-Z0-9_./+=~-]/g, "") +
          '"\n',
        stdio: ["pipe", "ignore", "ignore"],
      });
      if (key("GOOGLE_REFRESH") !== v) throw Error();
    });
  }
  if (cmd === "backup") {
    const d = new DatabaseSync(db, { readOnly: true });
    await backup(d, home + "backup-" + Date.now() + ".db").then(() =>
      console.log("Saved database in ~/.jarvis"),
    );
    return;
  }
  if (cmd === "restore") {
    if (await online()) throw new Fault("Stop Jarvis first");
    const file = process.argv[3];
    if (!/^backup-\d+\.db$/.test(file))
      throw new Fault("Supply a backup filename");
    const d = new DatabaseSync(home + file, { readOnly: true });
    if (d.prepare("pragma integrity_check").get()?.integrity_check !== "ok")
      throw Error();
    d.prepare("select objective from tasks").get();
    if (exists(db)) copyFileSync(db, home + "backup-" + Date.now() + ".db");
    copyFileSync(home + file, db + ".tmp");
    const restored = new Store(db + ".tmp");
    if (exists(db)) {
      restored.keepLiveGuards(db);
    }
    restored.set("paused", true);
    restored.db.close();
    renameSync(db + ".tmp", db);
    console.log(
      "Restored paused. Review usage, schedules and Telegram before resuming.",
    );
    return;
  }
  if (cmd === "status") return console.log((await online()) || "Offline");
  if (cmd === "stop" || cmd === "restart") {
    if (await online()) {
      console.log(await control("stop"));
      await wait(500);
    }
    if (cmd === "stop") return;
  }
  if (cmd === "restart" || cmd === "start") return start();
  if (cmd === "login") {
    const u = url + "/#" + (await control("login"));
    execFileSync("open", [u]);
    return;
  }
  console.log(await control(cmd));
}
main().catch((e) => {
  console.error(safe(e), "Check npm run doctor and docs/SETUP.md");
  process.exitCode = 1;
});
