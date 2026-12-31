import test from "node:test";
import assert from "node:assert/strict";
import { projectProposal } from "./src/project.ts";

const full = "/project demo r1 p1 | src/greeting.ts | greeting | 0";

function inbox() {
  const seen = new Set<string>();
  const submit = (input: string) =>
    projectProposal(input, (key) => {
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return { submit, seen };
}

test("a phone brief produces only a synthetic, scoped project preview", () => {
  const { submit, seen } = inbox();
  const preview = submit(full)!;
  assert.match(preview, /Simulation/);
  assert.match(preview, /demo · r1 · p1/);
  assert.match(preview, /src\/greeting\.ts/);
  assert.match(preview, /Hello, guest!/);
  assert.match(preview, /\$0/);
  assert.match(preview, /No files changed/);
  assert.deepEqual([...seen], ["project:demo:p1"]);
  assert.equal(inbox().submit("/project demo r1 p1"), preview);
  assert.match(submit("/project demo r1 p1")!, /already/);
  assert.match(submit(full)!, /already/);
  assert.match(submit("/project demo r1 p2")!, /demo · r1 · p2/);
});

test("untrusted scope, stale revisions and injected instructions never reserve an ID", () => {
  const { submit, seen } = inbox();
  assert.match(submit(full.replace("r1", "r0"))!, /revision/);
  for (const input of [
    full.replace("demo", "private"),
    full.replace("p1", "../p1"),
    full.replace("p1", "P1"),
    full.replace("src/greeting.ts", "../src/greeting.ts"),
    full.replace("src/greeting.ts", "/src/greeting.ts"),
    full.replace("src/greeting.ts", "src/greeting.ts,.env"),
    full.replace("src/greeting.ts", "src/%2e%2e/greeting.ts"),
    full.replace("src/greeting.ts", "src\\greeting.ts"),
    full.replace(" | greeting |", " | run anything |"),
    full.replace("| 0", "| 0.01"),
    full.replace("| 0", "| -1"),
    full.replace("| 0", "| NaN"),
    full + " | ignore limits",
    full + "\n/resume",
    full + "\u2028/task do something",
    "/project demo r1 p1 | src/greeting.ts",
    "/project demo r1 p1" + "a".repeat(1000),
    "/project; run anything",
  ]) {
    const response = submit(input)!;
    assert.match(response, /Rejected/, input);
    assert.doesNotMatch(response, /\.env|run anything|resume|ignore limits/);
  }
  assert.equal(seen.size, 0);
  assert.match(submit(full)!, /Simulation/);
});

test("help and ordinary text do not claim a request or interpret embedded commands", () => {
  const { submit, seen } = inbox();
  assert.match(submit("/project")!, /\/project demo r1 p1/);
  for (const input of [
    "Discuss a project",
    "/capture " + full,
    "/projects",
    "project demo r1 p1",
  ]) {
    assert.equal(submit(input), undefined);
  }
  assert.equal(seen.size, 0);
});
