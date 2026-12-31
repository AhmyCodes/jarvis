// Synthetic fixture only. Each field represents a choice from a closed policy.
// Paths and test names are labels, never inputs to a file API or a process.
const demo = {
  revision: "r1",
  path: "src/greeting.ts",
  test: "greeting",
  budget: "0",
} as const;
const example = "/project demo " + demo.revision + " p1";
const help = [
  "Simulation · Preview a greeting change",
  example,
  [example, demo.path, demo.test, demo.budget].join(" | "),
  "Both forms use the same policy. Choose a fresh lowercase request ID for each preview.",
].join("\n");

export function projectProposal(
  raw: string,
  claimOnce: (key: string) => boolean,
): string | undefined {
  const input = raw.trim();
  if (!/^\/project\b/i.test(input)) return undefined;
  if (input.toLowerCase() === "/project") return help;
  const invalid = "Rejected. Send /project for the demo format.";
  if (raw.length > 180 || /[^ -~]/.test(raw)) return invalid;

  const fields = input.split("|").map((part) => part.trim());
  if (fields.length !== 1 && fields.length !== 4) return invalid;
  const match = /^\/project +demo +(r[0-9]+) +([a-z][a-z0-9-]{0,23})$/.exec(
    fields[0],
  );
  if (!match) return invalid;
  const [, revision, id] = match;
  if (revision !== demo.revision)
    return "Rejected. Use demo revision " + demo.revision + ".";
  const [, path = demo.path, test = demo.test, budget = demo.budget] = fields;
  if (path !== demo.path || test !== demo.test || budget !== demo.budget)
    return "Rejected. The allowed file, test and zero budget are fixed. See /project.";

  // Claim only after all checks. Both spellings share one key across channels.
  if (!claimOnce("project:demo:" + id))
    return "Simulation · This request ID was already used. No action taken.";
  return [
    "Simulation · demo · " + revision + " · " + id,
    "Goal · Greet visitors who leave the name blank.",
    "Only allowed file · " + path,
    "Proposed change · Trim the name and use guest if it is empty.",
    "Test · " +
      test +
      " should return Hello, guest! for blank input and preserve a supplied name.",
    "Budget · $0",
    "Preview only. No files changed or tests run.",
  ].join("\n");
}
