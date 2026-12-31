import { createServer } from "node:net";
import { existsSync, lstatSync, unlinkSync } from "node:fs";
import type { Jarvis } from "./core.ts";

// Never forward arbitrary dictation to the general router or a model.
export function localCommand(j: Jarvis, input: string) {
  const q = input.trim();
  if (j.s.paused) return "Jarvis paused";
  if (q === "status") return "Online";
  if (!q || q.length > 2000 || /[\r\n\0]/.test(q)) return "Invalid command";
  if (/^(brief|briefing|where are we|what.s next)[?.!]?$/i.test(q))
    return j.brief();
  if (/^(show )?(my )?tasks[.!?]?$/i.test(q))
    return (
      j.s
        .tasks()
        .map((t) => "#" + t.id + " · " + t.status + " · " + t.objective)
        .join("\n") || "No tasks"
    );
  if (/^inbox$/i.test(q)) {
    const items = j.s
      .tasks()
      .filter(
        (t) => t.status === "active" && !t.schedule && t.context === "review",
      );
    return (
      items.map((t) => "#" + t.id + " · " + t.objective).join("\n") ||
      "No open manual tasks."
    );
  }
  if (/^memory .+/i.test(q))
    return (
      j.s
        .memory(q.slice(7))
        .slice(0, 10)
        .map((x) => "#" + x.id + " · " + x.content)
        .join("\n") || "No matching memories"
    );
  const task = q.match(/^(?:task|add task|new task)\s+(.+)$/i);
  if (task) {
    const found = j.s
      .tasks()
      .find(
        (t) =>
          t.objective.toLowerCase() === task[1].toLowerCase() &&
          !["completed", "cancelled"].includes(t.status),
      );
    if (found) return "Already tracking #" + found.id;
    return "Saved manual task #" + j.s.add(task[1], "review");
  }
  const memory = q.match(/^remember (?:that )?(.+)$/i);
  if (memory) {
    if (/^remember (?:to|when|what|who|why|how|where|if|whether)\b/i.test(q))
      return "Nothing saved. Use Remember that followed by a fact.";
    const found = j.s
      .memory()
      .find(
        (x) =>
          x.source === "companion" &&
          x.content.toLowerCase() === memory[1].toLowerCase(),
      );
    if (found) return "Already saved memory #" + found.id;
    return (
      "Saved memory #" + j.s.remember(memory[1], "preference", "companion")
    );
  }
  return "Unknown command. Try briefing, tasks, task … or remember …";
}

export function listenLocal(path: string, j: Jarvis) {
  if (existsSync(path)) {
    if (!lstatSync(path).isSocket()) throw Error("Unexpected companion path");
    unlinkSync(path);
  }
  const server = createServer((socket) => {
    socket.on("error", () => {}).setTimeout(5000, () => socket.destroy());
    let data = "";
    socket.setEncoding("utf8");
    socket.on("data", (chunk) => {
      data += chunk;
      if (data.length > 4096) return socket.destroy();
      if (!data.includes("\n")) return;
      socket.pause();
      try {
        socket.end(localCommand(j, data.split("\n")[0]).slice(0, 24000));
      } catch {
        socket.end("Local request failed");
      }
    });
  });
  server.on("error", () => j.s.log("companion", "listen", "failed"));
  return server.listen(path);
}
