import test from "node:test";
import assert from "node:assert/strict";
import { Store } from "./src/store.ts";
import { Jarvis } from "./src/core.ts";
import { Telegram } from "./src/channel.ts";

function fixture() {
  const s = new Store(":memory:");
  const j = new Jarvis(s, async () => {
    throw Error("unexpected sync");
  });
  const t = new Telegram(j, { OWNER_ID: "12", TELEGRAM_TOKEN: "fixture" });
  let id = 0;
  const send = async (text: string) =>
    (await t.receive({
      update_id: ++id,
      message: { chat: { type: "private", id: 12 }, from: { id: 12 }, text },
    }))!;
  return { s, j, t, send };
}
test("requested daily summary labels cache age and gaps without scheduling or sending", async (ctx) => {
  const now = Date.UTC(2030, 0, 1, 12);
  ctx.mock.timers.enable({ apis: ["Date"], now });
  const { s, send, t } = fixture();
  s.set("Calendar", { at: now - 120000, lines: ["Team sync"] });
  s.set("Gmail", { at: now - 7200000, lines: ["Action · stale"] });
  const before = s.tasks();
  let sends = 0;
  t.send = async () => {
    sends++;
  };
  const answer = await send("Hey Jarvis, can you give me my daily summary?");
  assert.match(answer, /Calendar · 2 min ago/);
  assert.match(answer, /Team sync/);
  assert.match(answer, /Gmail · stale .*120 min ago/);
  assert.doesNotMatch(answer, /Action · stale/);
  assert.match(answer, /GitHub · Unavailable/);
  assert.deepEqual(s.tasks(), before);
  assert.equal(sends, 0);
});
test("dictated task, follow-up, reset and no accidental reminders", async () => {
  const { send, s } = fixture();
  assert.match(
    await send("Hey, Jarvis. Could you please add Buy tea to my to-do list?"),
    /Saved manual task #1/,
  );
  assert.match(await send("Jarvis, capture: Buy tea."), /Already tracking/);
  assert.match(await send("What did you just save?"), /Buy tea/);
  assert.match(await send("What's on my plate today?"), /Buy tea/);
  for (const q of [
    "Check my mail every hour",
    "Remind me tomorrow",
    "Don't remember my password",
    "Complete task 1.",
    "Run Terminal",
    "Can you send an email?",
  ])
    await send(q);
  assert.equal(s.tasks().length, 1);
  assert.equal(s.tasks()[0].status, "active");
  assert.equal(s.tasks()[0].due, null);
  assert.deepEqual(s.memory(), []);
  await send("Start over.");
  assert.doesNotMatch(await send("What did you just save?"), /Buy tea/);
});
test("explicit durable recall, duplicate suppression, expiry and scoped references", async (ctx) => {
  ctx.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2030, 0, 1) });
  const { send, s, j } = fixture();
  assert.match(
    await send("Jarvis, please remember that I prefer tea."),
    /Saved memory #1/,
  );
  assert.match(await send("Remember that I prefer tea."), /Already/);
  assert.equal(s.memory().length, 1);
  assert.match(await send("What do you remember about tea?"), /#1.*tea/);
  assert.match(await send("What did I just ask you to remember?"), /tea/);
  ctx.mock.timers.tick(31 * 60000);
  assert.doesNotMatch(await send("What did you just save?"), /tea/);
  assert.match(await send("What are my preferences?"), /tea/);
  j.pause(true);
  assert.equal(await send("Show my tasks."), "Paused");
  assert.equal(await send("Hey Jarvis, are you online?"), "Paused");
});
test("voice uses only read intents, keyboard handles smart punctuation", async () => {
  const { send, t, j, s } = fixture();
  t.paidSpeech = j.paid.bind(j);
  let calls = 0;
  t.audio = async () => Buffer.from("fixture");
  j.model = async () => ({
    text:
      ++calls === 1
        ? "Hey Jarvis, what’s on my plate today?"
        : "Remember that I like tea.",
    input: 0,
    output: 0,
  });
  const voice = (id: number) =>
    t.receive({
      update_id: id,
      message: {
        chat: { type: "private", id: 12 },
        from: { id: 12 },
        voice: { file_id: "a", duration: 2, file_size: 10 },
      },
    });
  assert.match((await voice(10))!, /No open manual/);
  assert.match((await voice(11))!, /Review this/);
  assert.equal(await send("Jarvis, are you online?"), "Online");
  assert.equal(calls, 2);
  assert.deepEqual(s.memory(), []);
});
test("local voice is metered before inference and never falls through to paid AI", async () => {
  const { s, j, t } = fixture();
  let paid = 0,
    downloads = 0;
  j.model = async () => {
    paid++;
    throw Error();
  };
  t.audio = async () => {
    downloads++;
    return Buffer.from("fixture");
  };
  t.localSpeech = async () => "Hey Jarvis, give me my daily summary.";
  const note = (id: number, duration = 10) =>
    t.receive({
      update_id: id,
      message: {
        chat: { type: "private", id: 12 },
        from: { id: 12 },
        voice: { file_id: "a", duration, file_size: 10 },
      },
    });
  assert.match((await note(1))!, /Next/);
  assert.equal(await note(1), undefined);
  assert.match((await note(2, 31))!, /30 seconds/);
  t.localSpeech = async () => {
    throw Error("private failure");
  };
  assert.match((await note(3))!, /Local transcription failed/);
  assert.equal(s.rows("select sum(seconds) n from usage")[0].n, 20);
  s.run("update usage set seconds=900");
  assert.match((await note(4))!, /limit/);
  assert.equal(downloads, 2);
  assert.equal(paid, 0);
  assert.equal(s.totals().today, 0);
});

test("pause interrupts local speech and drops late results across resume", async () => {
  const { j, t, s } = fixture();
  t.audio = async () => Buffer.from("fixture");
  t.localSpeech = async (_data, signal) => {
    j.pause(true);
    j.pause(false);
    assert.ok(signal.aborted);
    return "Show my tasks.";
  };
  const answer = await t.receive({
    update_id: 99,
    message: {
      chat: { type: "private", id: 12 },
      from: { id: 12 },
      voice: { file_id: "a", duration: 6, file_size: 20 },
    },
  });
  assert.equal(answer, "Paused");
  assert.equal(s.rows("select state from usage")[0].state, "failed");
});

test("questions about memory and commands inside notes are inert", async () => {
  const { s, send } = fixture();
  for (const q of [
    "Do you remember that I like tea?",
    "Can you remember what I said yesterday?",
    "Remember when we went hiking?",
    "Remember to call tomorrow.",
    "Task status?",
  ])
    await send(q);
  assert.deepEqual(s.memory(), []);
  assert.deepEqual(s.tasks(), []);
  await send("Please remember that /pause is an example.");
  assert.equal(s.paused, false);
  assert.match(
    await send("What do you remember about example?"),
    /pause is an example/,
  );
});

test("chat credentials alone cannot download or upload audio", async () => {
  const { j, t } = fixture();
  let calls = 0;
  t.audio = async () => {
    calls++;
    return Buffer.from("fixture");
  };
  j.model = async () => {
    calls++;
    throw Error();
  };
  const answer = await t.receive({
    update_id: 9,
    message: {
      chat: { type: "private", id: 12 },
      from: { id: 12 },
      voice: { file_id: "a", duration: 6, file_size: 20 },
    },
  });
  assert.match(answer!, /local speech setup/);
  assert.equal(calls, 0);
});
