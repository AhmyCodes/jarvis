import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { Fault } from "./core.ts";
import { telegramCall } from "./channel.ts";

export function pairedOwner(
  batch: any[],
  challenge: string,
  start: number,
  now: number,
) {
  if (now < start || now - start > 300) throw new Fault("Pairing expired");
  const matches = batch.filter((u) => {
    const m = u.message;
    return (
      Number.isSafeInteger(u.update_id) &&
      u.update_id >= 0 &&
      m?.chat?.type === "private" &&
      m.from?.is_bot === false &&
      Number.isSafeInteger(m.from.id) &&
      m.from.id > 0 &&
      m.chat.id === m.from.id &&
      !m.forward_origin &&
      !m.via_bot &&
      Number.isSafeInteger(m.date) &&
      m.date >= start - 5 &&
      m.date <= now + 5 &&
      typeof m.text === "string" &&
      ["/pair " + challenge, "/start " + challenge].includes(m.text.trim())
    );
  });
  if (!matches.length && batch.length < 100)
    throw new Fault("No matching private message");
  if (batch.length >= 100)
    throw new Fault("Too many pending updates. Use a fresh dedicated bot.");
  if (new Set(matches.map((u) => u.message.from.id)).size !== 1)
    throw new Fault("Multiple accounts tried to pair. Cancelled for safety.");
  if (new Set(matches.map((u) => u.update_id)).size !== matches.length)
    throw new Fault("Duplicate update in pairing response");
  return {
    owner: String(matches[0].message.from.id),
    offset: Math.max(...batch.map((u) => u.update_id)) + 1,
  };
}

function dialog(...args: string[]) {
  try {
    const input = args[0] !== "telegram" ? args.pop() + "\n" : "";
    return execFileSync(".runtime/jarvis-pair", args, {
      input,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
    }).trim();
  } catch {
    throw new Fault("Setup cancelled");
  }
}
function save(name: string, value: string) {
  // Only validated, whitespace-free values enter security's stdin. Never pass secrets in argv.
  if (!/^[A-Za-z0-9_:.-]+$/.test(value))
    throw new Fault("Invalid credential format");
  try {
    execFileSync("/usr/bin/security", ["-i"], {
      input:
        "add-generic-password -s JarvisLocal -a " +
        name +
        " -w " +
        value +
        "\n",
      stdio: ["pipe", "ignore", "ignore"],
    });
  } catch {
    throw new Fault("Keychain save failed");
  }
}
export async function pairTelegram() {
  const token = dialog("telegram");
  if (!/^[1-9]\d{4,15}:[\w-]{25,100}$/.test(token))
    throw new Fault("Invalid Telegram token format");
  const me = await telegramCall(token, "getMe", {});
  if (
    !me?.is_bot ||
    !/^[a-zA-Z0-9_]+$/.test(me.username) ||
    me.can_join_groups !== false
  )
    throw new Fault(
      "Disable group joining with BotFather /setjoingroups first",
    );
  const webhook = await telegramCall(token, "getWebhookInfo", {});
  if (webhook?.url !== "")
    throw new Fault("Use a dedicated bot without a webhook");
  const challenge = randomBytes(8).toString("hex");
  const seconds = () => Math.floor(Date.now() / 1000);
  const start = seconds();
  for (let attempt = 0; attempt < 3; attempt++) {
    dialog(attempt ? "retry" : "pair", me.username, challenge);
    for (let poll = 0; poll < 4; poll++) {
      const batch = await telegramCall(token, "getUpdates", {
        timeout: 2,
        limit: 100,
        allowed_updates: ["message"],
      });
      try {
        const { owner, offset } = pairedOwner(
          batch,
          challenge,
          start,
          seconds(),
        );
        save("TELEGRAM_PAIR", token + ":" + owner + ":" + offset);
        return;
      } catch (error) {
        if (!(
          error instanceof Fault &&
          error.message === "No matching private message"
        ))
          throw error;
        if (poll < 3) await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
  }
  throw new Fault(
    "No pairing message received. Check the bot name and try again.",
  );
}
