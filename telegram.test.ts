import test from "node:test";
import assert from "node:assert/strict";
import { Telegram } from "./src/channel.ts";
import { Jarvis } from "./src/core.ts";
import { Store } from "./src/store.ts";
import { NotDelivered } from "./src/outbox.ts";

function setup() {
  const s = new Store(":memory:");
  const j = new Jarvis(s, async () => []);
  const t = new Telegram(j, {
    OWNER_ID: "12",
    TELEGRAM_TOKEN: "fixture",
    PAIR_OFFSET: "10",
  });
  t.call = async () => {
    throw new Error("No transport in a synthetic test");
  };
  return { t, j, s };
}
function update(id: number, patch: Record<string, unknown> = {}) {
  return {
    update_id: id,
    message: {
      chat: { type: "private", id: 12 },
      from: { id: 12, is_bot: false },
      text: "/status",
      date: Math.floor(Date.now() / 1000),
      ...patch,
    },
  };
}

test("one poll skips untrusted or old commands, keeps a monotonic cursor and records only reply metadata", async () => {
  const { t, s } = setup();
  const sent: object[] = [];
  const batch = [
    update(9),
    update(10, { text: "/remember test only", date: 1 }),
    update(11, { from: { id: 13 } }),
    update(12),
    update(12),
    update(11, { text: "/pause" }),
  ];
  t.call = async (method, args) => {
    if (method === "getUpdates") return batch;
    assert.equal(method, "sendMessage");
    sent.push(args);
    return { chat: { id: 12 }, message_id: 99 };
  };
  await t.pollOnce();
  await t.pollOnce();
  assert.equal(s.paused, false);
  assert.deepEqual(s.memory(), []);
  assert.equal(s.get(t.offsetKey, 0), 13);
  assert.equal(s.get("telegram", ""), "Connected");
  assert.ok(s.get("telegramLastPollAt", 0) > 0);
  assert.deepEqual(Object.keys(s.get("telegramLastReply", {})).sort(), [
    "at",
    "state",
  ]);
  assert.equal(s.get<any>("telegramLastReply", {}).state, "accepted");
  assert.deepEqual(sent, [
    {
      chat_id: "12",
      text: "Online",
      link_preview_options: { is_disabled: true },
    },
  ]);
});
test("rejected and uncertain sends never replay commands", async () => {
  for (const failure of [new NotDelivered(), new Error("fixture"), null]) {
    const { t, s } = setup();
    let sends = 0;
    t.call = async (method) => {
      if (method === "getUpdates")
        return [update(15, { text: "/remember demo" })];
      sends++;
      if (failure) throw failure;
      return { chat: { id: 15 }, message_id: 123 };
    };
    await t.pollOnce();
    await t.pollOnce();
    assert.equal(sends, 1);
    assert.equal(s.memory().length, 1);
    assert.equal(
      s.get<any>("telegramLastReply", {}).state,
      failure instanceof NotDelivered ? "rejected" : "unknown",
    );
  }
});
test("unreviewed voice transcriptions cannot dispatch a mutation or second model call", async () => {
  const { t, j, s } = setup();
  t.paidSpeech = j.paid.bind(j);
  let downloads = 0,
    charges = 0;
  j.model = async () => {
    charges++;
    return { text: "/remember secret phrase", input: 0, output: 0 };
  };
  t.audio = async () => {
    downloads++;
    return Buffer.from("synthetic");
  };
  const voice = { duration: 10, file_size: 100, file_id: "voice" };
  const reply = await t.receive(update(12, { text: undefined, voice }));
  assert.match(reply!, /review/i);
  assert.equal(s.memory().length, 0);
  assert.equal(
    await t.receive(update(12, { text: undefined, voice })),
    undefined,
  );
  assert.match(
    (await t.receive(
      update(13, { text: undefined, voice: { ...voice, duration: "10" } }),
    ))!,
    /limit/i,
  );
  assert.equal(downloads, 1);
  assert.equal(charges, 1);
});
test("a delayed or forged timestamp cannot trigger owner actions", async () => {
  const { t, s } = setup();
  for (const [i, date] of [1, Date.now(), "recent"].entries()) {
    assert.equal(
      await t.receive(update(10 + i, { date, text: "/pause" })),
      undefined,
    );
  }
  assert.equal(s.paused, false);
});

test("keyboard dictation captures one inert manual task and rejects multiline input", async () => {
  const { t, s } = setup();
  assert.match(
    (await t.receive(
      update(10, { text: "Jarvis, capture check the schedule" }),
    ))!,
    /Saved manual task/,
  );
  assert.match(
    (await t.receive(update(11, { text: "Capture check the schedule" })))!,
    /Already tracking/,
  );
  assert.match(
    (await t.receive(update(12, { text: "Jarvis, capture /pause\n/resume" })))!,
    /Invalid/,
  );
  assert.equal(s.tasks().length, 1);
  assert.equal(s.tasks()[0].due, null);
  assert.equal(s.tasks()[0].objective, "check the schedule");
  assert.equal(s.totals().today, 0);
});

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
test("reconnect after a lost reply keeps the cursor and never repeats a capture", async () => {
  const dir = mkdtempSync(tmpdir() + "/phone-reconnect-");
  const env = { OWNER_ID: "12", TELEGRAM_TOKEN: "fixture", PAIR_OFFSET: "10" };
  const capture = update(11, { text: "/capture synthetic review" });
  let store = new Store(dir + "/fixture");
  try {
    const before = new Telegram(new Jarvis(store, async () => []), env);
    before.call = async (method) => {
      if (method === "getUpdates") return [capture];
      throw new Error("network interrupted after request");
    };
    await before.pollOnce();
    assert.equal(store.get<any>("telegramLastReply", {}).state, "unknown");
    store.db.close();
    store = new Store(dir + "/fixture");
    const after = new Telegram(new Jarvis(store, async () => []), env);
    const responses: string[] = [];
    after.call = async (method, params: any) => {
      if (method === "getUpdates") {
        assert.equal(params.offset, 12);
        return [
          capture,
          update(12, { from: { id: 42, is_bot: false }, text: "/pause" }),
          update(13, { text: "/inbox" }),
        ];
      }
      responses.push(params.text);
      return { chat: { id: 12 }, message_id: 1 };
    };
    await after.pollOnce();
    assert.equal(store.tasks().length, 1);
    assert.equal(store.paused, false);
    assert.equal(responses.length, 1);
    assert.match(responses[0], /Manual inbox · 1 open/);
    assert.equal(store.get(after.offsetKey, 0), 14);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true });
  }
});

test("restore keeps paired cursors, reply uncertainty and replay guards from the live database", () => {
  const dir = mkdtempSync(tmpdir() + "/phone-restore-");
  const path = dir + "/live";
  const live = new Store(path);
  const restored = new Store(":memory:");
  try {
    live.set("offset:fixture:10", 40);
    live.set("telegramLastReply", { state: "unknown", at: 4 });
    live.run("insert into seen values(?)", "tg39");
    live.set("projectPreview", "new preview");
    restored.set("offset:fixture:10", 20);
    restored.set("projectPreview", "backup preview");
    restored.keepLiveGuards(path);
    assert.equal(restored.get("offset:fixture:10", 0), 40);
    assert.equal(restored.get<any>("telegramLastReply", {}).state, "unknown");
    assert.equal(restored.rows("select id from seen")[0].id, "tg39");
    assert.equal(restored.get("projectPreview", ""), "backup preview");
  } finally {
    restored.db.close();
    live.db.close();
    rmSync(dir, { recursive: true });
  }
});
