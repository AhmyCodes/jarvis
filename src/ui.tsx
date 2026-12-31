import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
type Row = Record<string, any>;
const pages = [
  "Overview",
  "Tasks",
  "Memory",
  "Connections",
  "Activity",
  "Settings",
];
const date = (t: number) => (t ? new Date(t).toLocaleString() : "—");
async function api(action: string, value?: unknown, id?: number) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, value, id }),
  });
  if (!r.ok) throw Error(r.status === 401 ? "Locked" : await r.text());
  return r.json();
}
function lines(text: string) {
  return text.split(/(https:\/\/[^\s]+)/g).map((x, i) =>
    i % 2 ? (
      <a key={i} href={x} target="_blank" rel="noreferrer">
        Open source ↗
      </a>
    ) : (
      x
    ),
  );
}

function AppointmentEditor({
  task,
  zone,
  send,
}: {
  task: Row;
  zone: string;
  send: (q: string) => void;
}) {
  const r = task.plan?.rules;
  const { lines: offers, next } = task.comparison;
  const [attempt, setAttempt] = useState("demo");
  const [step, setStep] = useState("start");
  const form = (kind: "rules" | "slot" | "callback") => {
    const rules = kind === "rules",
      sim = kind === "callback";
    return (
      <form
        className="appointment"
        key={
          rules
            ? (JSON.stringify(r) ?? kind)
            : kind === "slot"
              ? JSON.stringify([r?.zone, task.plan.slots])
              : kind
        }
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const fields = ["time", "zone", "pickup", "fee"]
            .map((k) => String(f.get(k) ?? "").trim())
            .join(" ");
          const payload = sim
            ? [
                attempt,
                crypto.randomUUID(),
                step,
                step === "offer" ? fields : "",
              ]
                .join(" ")
                .trim()
            : rules
              ? fields + " " + (f.getAll("off").join(",") || "none")
              : fields;
          send("/" + kind + " " + task.id + " " + payload);
        }}
      >
        {sim && (
          <>
            <small>
              Offline exercise only. Use a new attempt ID for each call. Start,
              record consent, then simulate an offer.
            </small>
            <label>
              Attempt
              <input
                required
                pattern="[A-Za-z0-9_]{1,48}"
                value={attempt}
                onChange={(e) => setAttempt(e.target.value)}
              />
            </label>
            <label>
              Event
              <select value={step} onChange={(e) => setStep(e.target.value)}>
                {[
                  "start",
                  "consent",
                  "decline",
                  "offer",
                  "busy",
                  "voicemail",
                  "unverified",
                  "hold",
                  "interrupt",
                  "resume",
                  "end",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </>
        )}
        {(!sim || step === "offer") && (
          <>
            <label>
              {rules ? "Strictly after" : "Offered date and time"}
              <input
                name="time"
                type={rules ? "time" : "datetime-local"}
                required
                defaultValue={rules ? r?.after : undefined}
              />
            </label>
            <label>
              Time zone
              <input
                name="zone"
                required
                pattern="[^ ]+"
                defaultValue={r?.zone ?? zone}
              />
            </label>
            <label>
              Same-day pickup
              <select name="pickup" defaultValue={rules ? r?.pickup : "?"}>
                {(rules
                  ? [
                      ["same", "Required"],
                      ["any", "Optional"],
                    ]
                  : [
                      ["?", "Unknown"],
                      ["yes", "Yes"],
                      ["no", "No"],
                    ]
                ).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {rules ? "Max USD or any" : "Fee USD or ?"}
              <input
                name="fee"
                required
                defaultValue={rules ? (r?.limit ?? "any") : "?"}
              />
            </label>
          </>
        )}
        {rules && (
          <fieldset>
            <legend>Unavailable days in your time zone</legend>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <label key={day}>
                <input
                  type="checkbox"
                  name="off"
                  value={day}
                  defaultChecked={r?.excluded?.includes(day)}
                />
                {day}
              </label>
            ))}
          </fieldset>
        )}
        {kind === "slot" && (
          <small>
            Each new time adds an option. Saving the same time updates its
            details.
          </small>
        )}
        <button>
          {rules ? "Save rules" : sim ? "Simulate event" : "Compare offer"}
        </button>
      </form>
    );
  };
  return (
    <div className="appointment-box">
      <div aria-live="polite">
        {offers.length > 0 && <strong>{offers[0]}</strong>}
        <p>
          {next ||
            "Add rules and an offer to compare. Notes need manual review."}
        </p>
        {offers.length > 1 && (
          <details>
            <summary>Other offers ({offers.length - 1})</summary>
            {offers.slice(1).map((line: string, i: number) => (
              <p key={i}>{line}</p>
            ))}
          </details>
        )}
      </div>
      <details>
        <summary>Appointment rules</summary>
        {form("rules")}
      </details>
      <details>
        <summary>Structured offer</summary>
        {form("slot")}
      </details>
      <details>
        <summary>Simulated callback</summary>
        {form("callback")}
      </details>
    </div>
  );
}

function App() {
  const [d, set] = useState<Row>(),
    [page, go] = useState(0),
    [q, type] = useState(""),
    [answer, say] = useState(""),
    [status, mark] = useState("Connecting"),
    [filter, find] = useState(""),
    [busy, pending] = useState(false);
  async function refresh() {
    try {
      let x = await api("state");
      set(x);
      mark(x.paused ? "Paused" : "Online");
    } catch (e) {
      set(undefined);
      mark((e as Error).message === "Locked" ? "Locked" : "Offline");
    }
  }
  useEffect(() => {
    const code = location.hash.slice(1);
    history.replaceState(null, "", "/");
    void (async () => {
      if (code) await api("exchange", code).catch(() => {});
      await refresh();
    })();
    const timer = setInterval(refresh, 20000);
    return () => clearInterval(timer);
  }, []);
  async function act(a: string, v?: unknown, id?: number) {
    try {
      if (a === "ask") pending(true);
      say(await api(a, v, id));
      await refresh();
    } catch (e) {
      say((e as Error).message);
    } finally {
      if (a === "ask") pending(false);
    }
  }
  if (!d)
    return (
      <article className="lock">
        <b>JARVIS</b>
        <h1>{status}</h1>Open Terminal in the project and run{" "}
        <code>npm start</code> then <code>npm run login</code>.
      </article>
    );
  const tasks: Row[] = d.tasks,
    open = tasks.filter(
      (t) => !["completed", "cancelled", "paused"].includes(t.status),
    ),
    blocked = open.filter((t) => t.blocker);
  const connections = Object.entries(d.connections).map(([k, v]) => (
    <div className="row" key={k}>
      {k}
      <small>{String(v)}</small>
    </div>
  ));
  const activity = (items: Row[]) =>
    items.map((x, i) => (
      <div className="row" key={i}>
        <span>
          {x.action} · {x.result} {x.reason}
          <small>
            {date(x.at)} · {x.origin}
          </small>
        </span>
        <small>
          {x.ms} ms · ${x.cost.toFixed(5)}
        </small>
      </div>
    ));
  function task(t: Row, full = false) {
    return (
      <div className="item" key={t.id}>
        <div className="row">
          <span>
            {t.objective}
            <small>
              #{t.id} · {t.context} · {t.due ? "Next " + date(t.due) : "Manual"}
            </small>
          </span>
          <em>{t.status}</em>
        </div>
        {full && (
          <>
            <p>{[t.blocker, t.progress].filter(Boolean).join(" · ")}</p>
            <small>
              Created {date(t.created)} · Last {date(t.last)} · {t.permission} ·
              ${t.cost} per run · {t.criteria}
            </small>
            {t.context === "outcome" &&
              t.objective.startsWith("Appointment · ") &&
              !["paused", "completed", "cancelled"].includes(t.status) && (
                <AppointmentEditor
                  task={t}
                  zone={d!.settings.zone}
                  send={(q) => act("ask", q)}
                />
              )}
            {!["completed", "cancelled"].includes(t.status) && (
              <div className="buttons">
                {[
                  t.status === "paused" ? "resume" : "pause",
                  ...(t.context === "outcome" ? [] : ["complete"]),
                  "cancel",
                ].map((x) => (
                  <button key={x} onClick={() => act("ask", x + " " + t.id)}>
                    {x}
                  </button>
                ))}
                {t.context === "outcome" ? (
                  t.status !== "paused" && (
                    <>
                      {Object.entries({
                        note: "Add context",
                        wait: "Set follow-up",
                        offer: t.plan?.slots?.length
                          ? "Replace options with text"
                          : "Record offer",
                        rehearse: "Rehearse call",
                        confirm: "Confirm with evidence",
                      }).map(([op, label]) => (
                        <button
                          key={op}
                          onClick={() => {
                            const x = prompt(
                              op === "wait"
                                ? "Interval and reason, e.g. 24h check for reply"
                                : op === "rehearse"
                                  ? "Simulation only. Choose busy, offer or confirmed"
                                  : op === "confirm"
                                    ? "Enter actual evidence, such as date, time and confirmation reference"
                                    : op === "offer" && t.plan?.slots?.length
                                      ? "This removes all active options from comparison. History stays saved. Enter the replacement offer."
                                      : label,
                            );
                            if (x?.trim())
                              act("ask", op + " " + t.id + " " + x.trim());
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </>
                  )
                ) : (
                  <>
                    <button
                      onClick={() => {
                        let x = prompt(
                          "Daily HH:MM or interval in minutes",
                          t.schedule,
                        );
                        if (x) act("schedule", x, t.id);
                      }}
                    >
                      Schedule
                    </button>
                    {t.due && (
                      <button onClick={() => act("check", null, t.id)}>
                        Run now
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
            <details>
              <summary>History</summary>
              {d!.events
                .filter((e: Row) => e.task === t.id)
                .map((e: Row) => (
                  <p key={e.id}>
                    {date(e.at)} · {e.source} · {e.kind} · {e.detail}
                  </p>
                ))}
              {t.context !== "outcome" &&
                activity(
                  d!.activity.filter((x: Row) => x.action === "#" + t.id),
                )}
            </details>
          </>
        )}
      </div>
    );
  }
  return (
    <>
      <aside>
        <div className="brand">
          <i>◈</i>
          <div>
            <b>JARVIS</b>
            <small>Personal Intelligence</small>
          </div>
        </div>
        <nav>
          {pages.map((x, i) => (
            <button
              key={x}
              className={page === i ? "on" : ""}
              onClick={() => {
                go(i);
                find("");
              }}
            >
              <span aria-hidden="true">
                {["⊞", "☷", "◇", "⌁", "∿", "⚙"][i]}
              </span>
              {x}
            </button>
          ))}
        </nav>
        <small>LOCAL · V0.9</small>
      </aside>
      <main>
        <header>
          <h1>{pages[page]}</h1>
          <strong className={d.paused ? "warn" : ""}>● {status}</strong>
          <button onClick={() => act(d.paused ? "resume" : "pause")}>
            {d.paused ? "Resume" : "Ⅱ  Pause"}
          </button>
        </header>
        <form
          className="chat"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim() && !busy) {
              act("ask", q);
              type("");
            }
          }}
        >
          <input
            aria-label="Ask Jarvis"
            value={q}
            onChange={(e) => type(e.target.value)}
            placeholder={
              d.connections.OpenAI === "Disconnected"
                ? "Try /inbox, /brief or /memory travel…"
                : "Ask Jarvis or assign a task…"
            }
          />
          <button disabled={busy}>{busy ? "…" : "Send ↑"}</button>
        </form>
        {answer && (
          <article className="reply">
            <button onClick={() => say("")}>×</button>
            {lines(answer)}
          </article>
        )}
        {d.projectPreview && (page === 0 || page === 3) && (
          <article>
            <h2>Latest project simulation</h2>
            <div className="brief">{d.projectPreview}</div>
          </article>
        )}
        {page === 0 && (
          <>
            <div className="stats">
              {[
                ["Open assignments", open.length, 1],
                ["Blocked", blocked.length, 1],
                ["Estimated today", "$" + d.cost.today.toFixed(4), 4],
              ].map(([x, v, p]) => (
                <button key={x} onClick={() => go(Number(p))}>
                  {x}
                  <b>{v}</b>
                </button>
              ))}
            </div>
            <section>
              <div>
                <article>
                  <h2>Current briefing</h2>
                  <div className="brief">
                    {lines(
                      d.brief
                        .replace(
                          /Commitments & assignments[\s\S]*?Decisions · /,
                          "Decisions · ",
                        )
                        .replace(
                          /\n(Calendar|Gmail|GitHub|Decisions) · /g,
                          "\n\n$1 · ",
                        ),
                    )}
                  </div>
                </article>
                <article>
                  <h2>Recent activity</h2>
                  {activity(d.activity.slice(0, 4))}
                  {!d.activity.length && "No activity yet"}
                </article>
              </div>
              <div>
                <article>
                  <h2>Assignments</h2>
                  {open.slice(0, 5).map((x) => task(x))}
                  <button onClick={() => go(1)}>Manage tasks →</button>
                </article>
                <article>
                  <h2>Connections</h2>
                  {connections}
                </article>
              </div>
            </section>
          </>
        )}
        {page === 1 && (
          <article>
            <h2>Follow-through</h2>
            {!!d.deliveries?.length && (
              <details>
                <summary>Reminder delivery history</summary>
                <p>
                  Pending reminders wait for a connected channel and active
                  hours. Check unknown deliveries manually.
                </p>
                {d.deliveries.map((x: Row, i: number) => (
                  <p key={i}>
                    #{x.task} · {date(x.created)} · {x.state} · {x.attempts}{" "}
                    attempts
                  </p>
                ))}
              </details>
            )}
            <p>
              Track a result until you confirm it. Calls are simulations only.
            </p>
            <div className="buttons">
              {["Appointment", "Outcome"].map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    const title = prompt(
                      k === "Appointment"
                        ? "Who or what is the appointment for?"
                        : "What needs to happen?",
                    );
                    if (!title?.trim()) return;
                    const details = prompt(
                      "Constraints and completion criteria",
                    );
                    if (details?.trim())
                      act(
                        "ask",
                        "/" + k.toLowerCase() + " " + title + " | " + details,
                      );
                  }}
                >
                  + {k}
                </button>
              ))}
            </div>
            <input
              placeholder="Filter by status or objective"
              value={filter}
              onChange={(e) => find(e.target.value)}
            />
            {tasks
              .filter((t) =>
                (t.status + t.objective)
                  .toLowerCase()
                  .includes(filter.toLowerCase()),
              )
              .map((t) => task(t, true))}
          </article>
        )}
        {page === 2 && (
          <article>
            <input
              placeholder="Search content or category"
              value={filter}
              onChange={(e) => find(e.target.value)}
            />
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([JSON.stringify(d.memory, null, 2)]),
                );
                a.download = "memory.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 2000);
              }}
            >
              Export JSON
            </button>
            {d.memory
              .filter((x: Row) =>
                (x.content + x.category)
                  .toLowerCase()
                  .includes(filter.toLowerCase()),
              )
              .map((x: Row) => (
                <div className="item" key={x.id}>
                  <p>{x.content}</p>
                  <small>
                    {x.category} · {x.source} · {date(x.updated)} · Expires{" "}
                    {date(+x.expires)}
                  </small>
                  <button
                    onClick={() => {
                      let content = prompt("Memory", x.content);
                      if (!content) return;
                      let category = prompt("Category", x.category);
                      if (!category) return;
                      let expiry = prompt(
                        "Expiry YYYY-MM-DD or blank",
                        +x.expires
                          ? new Date(+x.expires).toISOString().slice(0, 10)
                          : "",
                      );
                      if (expiry !== null)
                        act(
                          "edit",
                          {
                            content,
                            category,
                            expires: expiry ? Date.parse(expiry) : 0,
                          },
                          x.id,
                        );
                    }}
                  >
                    Edit
                  </button>{" "}
                  <button
                    onClick={() =>
                      confirm("Delete this memory?") &&
                      act("delete", null, x.id)
                    }
                  >
                    Delete
                  </button>
                </div>
              ))}
          </article>
        )}
        {page === 3 && (
          <section>
            <div>
              <article>
                <h2>iPhone · Telegram</h2>
                <div className="row">
                  Private chat <strong>{d.phone.state}</strong>
                </div>
                <div className="row">
                  Last successful poll <small>{date(d.phone.lastPoll)}</small>
                </div>
                <div className="row">
                  Last reply{" "}
                  <small>
                    {d.phone.reply
                      ? d.phone.reply.state + " · " + date(d.phone.reply.at)
                      : "None recorded"}
                  </small>
                </div>
                <div className="row">
                  English voice notes{" "}
                  <small>
                    {d.phone.localVoice
                      ? "Local · up to 30s"
                      : "Local speech offline"}
                  </small>
                </div>
                <div className="row">
                  Last voice note{" "}
                  <small>
                    {d.phone.voice
                      ? d.phone.voice.result +
                        " · reply " +
                        d.phone.voice.reply +
                        " · " +
                        date(d.phone.voice.at)
                      : "None recorded since V0.9"}
                  </small>
                </div>
                <div className="row">
                  Proactive messages{" "}
                  <small>{d.phone.notifications ? "On" : "Off"}</small>
                </div>
                <p>
                  {d.phone.state === "Disconnected" ? (
                    <>
                      Use <code>npm run pair</code> in the project. Enter the
                      token only in the secure Mac dialog. Restart the service
                      after verification.
                    </>
                  ) : (
                    <>
                      Send <code>/status</code> in your private bot chat. An
                      accepted reply means Telegram received it. Check the phone
                      to confirm delivery.
                    </>
                  )}
                </p>
                <button onClick={() => refresh()}>Refresh status</button>
              </article>
              <article>
                <h2>What Jarvis can do</h2>
                <p>
                  Ask “What’s on my plate?” or “Give me my daily summary”. To
                  save a task, send “Add a task to check the schedule” as text.
                  Review voice transcripts before saving.
                </p>
                <button
                  onClick={() => act("ask", "/inbox")}
                  disabled={busy || d.paused}
                >
                  Show manual inbox
                </button>
                <p>
                  Enter <code>/project demo r1 p1</code> for a simulation. Each
                  ID works once. No files change.
                </p>
                <small>
                  Telegram carries your messages. Desktop actions require a
                  separate decision on the Mac.
                </small>
              </article>
            </div>
            <div>
              <article>
                <h2>Connections</h2>
                {connections}
                <p>
                  Manage credentials on this Mac. Open Tasks for individual
                  checks.
                </p>
                <small>
                  {d.connections.OpenAI === "Disconnected"
                    ? "AI is disconnected. Text commands work without paid inference."
                    : "AI is configured. Check limits in Settings before use."}
                </small>
              </article>
            </div>
          </section>
        )}
        {page === 4 && (
          <>
            <article>
              <h2>Estimated usage · ${d.cost.month.toFixed(5)} this month</h2>
              Provider billing unavailable. Includes pending reservations.
              {d.usage.map((x: Row) => (
                <p key={x.id}>
                  {date(x.at)} · {x.model} · {x.input} in / {x.output} out ·{" "}
                  {x.seconds}s · ${x.cost} {x.state}
                </p>
              ))}
            </article>
            <article>{activity(d.activity)}</article>
          </>
        )}
        {page === 5 && (
          <article>
            <h2>Limits & privacy</h2>
            <p>
              Read, analyze, draft and propose only. External writes denied.
              Owner messages and matching memories go to OpenAI when configured.
              Manage schedules under Tasks.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                act(
                  "settings",
                  Object.fromEntries(
                    Object.entries(d.settings).map(([k, v]) => [
                      k,
                      typeof v === "number" ? Number(data.get(k)) : data.get(k),
                    ]),
                  ),
                );
              }}
            >
              {Object.entries(d.settings).map(([k, v]) => (
                <label className="row" key={k}>
                  {(
                    {
                      quiet: "Quiet from (hour)",
                      wake: "Wake (hour)",
                      seconds: "Voice seconds",
                      bytes: "Voice bytes",
                      output: "Output tokens",
                      daily: "Daily USD",
                      monthly: "Monthly USD",
                      zone: "Time zone",
                    } as Row
                  )[k] || k}
                  {["model", "effort"].includes(k) ? (
                    <select name={k} defaultValue={String(v)}>
                      {(k === "model"
                        ? ["gpt-6-luna", "gpt-6.1-terra"]
                        : ["low", "medium"]
                      ).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      required
                      name={k}
                      type={typeof v === "number" ? "number" : "text"}
                      step="any"
                      defaultValue={String(v)}
                    />
                  )}
                </label>
              ))}
              <button>Save settings</button>
            </form>
          </article>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
