import type { Jarvis } from "./core.ts";
import { localCommand } from "./companion.ts";

// Only fixed read requests can cross the unreviewed speech boundary.
function phrase(text: string) {
  return text
    .trim()
    .replace(/[ \t]+/g, " ")
    .replace(/^(?:hey[, ]+)?jarvis\b[,.:! ?–—-]*/i, "")
    .replace(/^(?:(?:can|could|would) you |will you )?(?:please[, ]+)?/i, "")
    .replace(/[, ]+please[.!?]*$/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
}
export function readIntent(text: string) {
  if (/[\r\n\0]/.test(text) || text.length > 2200) return;
  const q = phrase(text).replace(/^\//, "").replace(/’/g, "'");
  if (/^(status|are you (online|paused|there)|system status)$/i.test(q))
    return "status";
  if (
    /^(brief|briefing|where are we|catch me up|what('s| is) next|how does my day look|what('s| is) on my agenda( today)?|(?:give me |show me |read me )?(?:(?:my|a|today's) )?(?:daily |morning |evening )?(?:briefing|summary|brief))$/i.test(
      q,
    )
  )
    return "brief";
  if (
    /^(inbox|show (?:me )?my inbox|what('s| is) (?:in my inbox|on my (?:plate|to[- ]?do list))( today)?|what do i (?:need|have) to do( today)?)$/i.test(
      q,
    )
  )
    return "inbox";
  if (/^(?:(?:show(?: me)?|list|read me) )?(?:my )?tasks$/i.test(q))
    return "tasks";
  if (/^(cost|spending|how much (have i spent|did i spend))$/i.test(q))
    return "cost";
}

export async function phoneText(j: Jarvis, text: string) {
  const s = j.s;
  const read = readIntent(text);
  if (read) return j.ask("/" + read, "telegram");
  if (/^\/(?!capture\b|remember\b)/i.test(text)) return j.ask(text, "telegram");
  if (/[\r\n\0]/.test(text) || text.length > 2200)
    return "Invalid input. Send one short line.";
  const q = text.startsWith("/") ? text.slice(1) : phrase(text);
  if (/^(pause|resume)( jarvis)?$/i.test(text)) return j.ask(text, "telegram");
  if (/^(new|start over|clear (?:our |recent )?chat)$/i.test(q))
    return j.ask("/new", "telegram");
  if (/^(hi|hey|hello|help|start|jarvis)$/i.test(q) || !q)
    return "Try “What’s on my plate?”, “Give me my daily summary”, “Add a task to buy tea” or “Remember that I like tea”.";
  if (/^what did (?:you just save|i just ask you to remember)$/i.test(q)) {
    const last = j.lastPhoneSave;
    if (last && Date.now() >= last.at && Date.now() - last.at < 1800000) {
      const item =
        last.kind === "memory"
          ? s.memory().find((x) => x.id === last.id)?.content
          : s.tasks().find((x) => x.id === last.id)?.objective;
      if (item) return "Last " + last.kind + " #" + last.id + " · " + item;
    }
    return "No recent save here. Ask for your inbox or saved memories.";
  }
  if (
    /^(?:correct|change|update) (?:that|it|memory|my preference)\b/i.test(q)
  ) {
    const match = q.match(/^correct memory #?(\d+) from (.+?) to (.+)$/i);
    const hint =
      "Nothing changed. Use “Correct memory 3 from old words to new words” with the exact saved text.";
    if (!match || match[3].length > 1995 || / to /i.test(match[3])) return hint;
    const prior = s
      .memory()
      .find(
        (x) =>
          x.id === Number(match[1]) &&
          x.source === "telegram" &&
          x.category === "preference" &&
          x.content === match[2],
      );
    if (!prior || prior.content === match[3]) return hint;
    s.db.exec("begin immediate");
    let id: number;
    try {
      s.run("update memory set expires=? where rowid=?", Date.now(), prior.id);
      id = Number(
        s.remember(match[3], "preference", "telegram", prior.expires),
      );
      s.db.exec("commit");
    } catch (error) {
      s.db.exec("rollback");
      throw error;
    }
    j.history.clear();
    j.lastPhoneSave = { kind: "memory", id, at: Date.now() };
    return "Updated memory #" + id + ". Previous version expired.";
  }
  const recall = q.match(
    /^(?:what do you (?:remember|know)|what have you saved|show (?:me )?my (?:memories|preferences)|what are my preferences|what do i prefer|recall|memory)(?: (?:about )?(.+))?$/i,
  );
  if (recall)
    return j.ask(
      "/memory " + (/^me$/i.test(recall[1] || "") ? "" : recall[1] || ""),
      "telegram",
    );
  if (
    !text.startsWith("/") &&
    (/^remember (?:to|when|what|who|how|where|why|if|whether)\b/i.test(q) ||
      /^task (?:status|list|details)\b/i.test(q))
  )
    return "Nothing saved. Ask “What do you remember about …?” or say “Add a task to …”.";
  const task =
    q.match(
      /^(?:capture|(?:add|save|create) (?:a |another )?(?:new )?task(?: to)?|task)[:, ]+(.+)$/i,
    ) || q.match(/^(?:add|put) (.+) (?:to|on) my (?:to[- ]?do|task) list$/i);
  const mem = q.match(/^remember[:, ]+(?:that )?(.+)$/i);
  if (task || mem) {
    const value = (task || mem)![1].trim();
    if (!value || value.length > 1995)
      return "Invalid input. Send one short line.";
    const kind = task ? "task" : "memory";
    const existing =
      mem &&
      s
        .memory()
        .find(
          (x) =>
            x.source === "telegram" &&
            x.content.toLowerCase() === value.toLowerCase(),
        );
    const result = task
      ? localCommand(j, "task " + value)
      : existing
        ? "Already saved memory #" + existing.id
        : await j.ask("/remember " + value, "telegram");
    const id = result.match(/#(\d+)$/);
    if (id) j.lastPhoneSave = { kind, id: Number(id[1]), at: Date.now() };
    return result;
  }
  if (/^(capture|remember|task)\b/i.test(q))
    return "Invalid request. Include what to save.";
  if (
    /^(?:send|run|open|execute|delete|publish|approve|schedule|monitor|check|remind|complete|cancel|pause|resume|track|follow up|book|buy|call)\b/i.test(
      q,
    )
  )
    return "No action taken. I can save a manual task if you say “Add a task to …”.";
  return j.converse(text, "telegram");
}
