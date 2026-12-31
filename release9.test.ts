import test from "node:test";
import assert from "node:assert/strict";
import { Store } from "./src/store.ts";
import { Jarvis } from "./src/core.ts";
import { localCommand } from "./src/companion.ts";
import { phoneText } from "./src/conversation.ts";
import { Telegram } from "./src/channel.ts";
function fixture() {
  const s = new Store(":memory:"),
    j = new Jarvis(s, async () => []);
  const t = new Telegram(j, { OWNER_ID: "12", TELEGRAM_TOKEN: "fixture" });
  return { s, j, t, send: (q: string) => phoneText(j, q) };
}

test("companion reads inbox and memory without creating assignments or repeating a save", () => {
  const { j, s } = fixture();
  localCommand(j, "task Review docs");
  localCommand(j, "remember that I like tea");
  assert.match(localCommand(j, "Remember that I like tea"), /Already/);
  assert.match(localCommand(j, "memory tea"), /like tea/);
  assert.match(localCommand(j, "inbox"), /Review docs/);
  assert.equal(s.memory().length, 1);
  assert.equal(s.tasks().length, 1);
  assert.match(localCommand(j, "remember when we met?"), /Nothing saved/);
  assert.equal(s.memory().length, 1);
});

test("correction requires an exact active phone preference, keeps history and clears stale chat", async () => {
  const { s, j, send } = fixture();
  await send("Remember that I like tea.");
  s.remember("profile fixture", "profile", "owner");
  j.history.set("telegram", { at: Date.now(), turns: ["tea"] });
  for (const q of [
    "Change that to coffee",
    "Correct memory 2 from profile fixture to coffee",
    "Correct memory 1 from milk to coffee",
  ])
    assert.match(await send(q), /Nothing changed/);
  assert.match(
    await send("Correct memory 1 from I like tea to I prefer coffee."),
    /Updated memory #3/,
  );
  assert.equal(s.memory("tea").length, 0);
  assert.equal(s.memory("tea", true).length, 1);
  assert.equal(j.history.size, 0);
  assert.match(await send("What did you just save?"), /coffee/);
  assert.match(
    await send("Correct memory 1 from I like tea to milk"),
    /Nothing changed/,
  );
  assert.equal(s.memory().length, 2);
});
test("voice receipt ties outcome to its own delivery and retains no transcript", async () => {
  const { s, t } = fixture();
  const update = (id: number, patch: object) => ({
    update_id: id,
    message: {
      chat: { type: "private", id: 12 },
      from: { id: 12, is_bot: false },
      date: Math.floor(Date.now() / 1000),
      ...patch,
    },
  });
  const voice = { duration: 3, file_size: 90, file_id: "fixture" };
  let batch = [update(1, { voice, from: { id: 99, is_bot: false } })];
  let reject = false;
  t.call = async (method) => {
    if (method === "getUpdates") return batch;
    if (reject) throw Error();
    return { chat: { id: 12 }, message_id: 1 };
  };
  t.localSpeech = async () => "private synthetic phrase";
  t.audio = async () => Buffer.from("fixture");
  await t.pollOnce();
  assert.equal(s.get("telegramVoice", null), null);
  batch = [update(2, { voice }), update(3, { text: "/status" })];
  await t.pollOnce();
  const receipt = s.get<any>("telegramVoice", {});
  assert.equal(receipt.result, "review");
  assert.equal(receipt.reply, "accepted");
  assert.deepEqual(Object.keys(receipt).sort(), ["at", "reply", "result"]);
  reject = true;
  batch = [update(4, { voice: { ...voice, duration: 31 } })];
  await t.pollOnce();
  assert.equal(s.get<any>("telegramVoice", {}).reply, "unknown");
  assert.equal(s.get<any>("telegramVoice", {}).result, "limit");
  reject = false;
  batch = [update(5, { text: "/status" })];
  await t.pollOnce();
  assert.equal(s.get<any>("telegramVoice", {}).reply, "unknown");
});

test("a failed replacement leaves the original active and does not change follow-up context", async () => {
  const { j, s, send } = fixture();
  await send("Remember that tea is first.");
  const original = s.remember.bind(s);
  s.remember = () => {
    throw Error("synthetic storage failure");
  };
  await assert.rejects(
    send("Correct memory 1 from tea is first to coffee is first"),
    /synthetic/,
  );
  s.remember = original;
  assert.equal(s.memory("tea").length, 1);
  assert.match(await send("What did you just save?"), /tea is first/);
  assert.equal(j.lastPhoneSave?.id, 1);
});
