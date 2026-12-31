import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { Fault, type IntegrationAdapter } from "./core.ts";
export type Secrets = Record<string, string>;
type Json = Record<string, any>;
export async function request(url: string, opt: RequestInit) {
  let r;
  try {
    r = await fetch(url, { ...opt, redirect: "error" });
  } catch {
    throw new Fault("Network unavailable");
  }
  if (r.status === 401 || (r.status === 400 && url.includes("oauth2")))
    throw new Fault("Credentials expired — reconnect");
  if (!r.ok) throw new Fault("HTTP " + r.status);
  return r.json() as Promise<any>;
}
function exchange(env: Secrets, params: Secrets, signal: AbortSignal) {
  return request("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal,
    body: new URLSearchParams({
      client_id: env.GOOGLE_ID,
      client_secret: env.GOOGLE_SECRET,
      ...params,
    }),
  });
}
export function authorize(env: Secrets, save: (v: string) => void) {
  if (!env.GOOGLE_ID || !env.GOOGLE_SECRET)
    throw new Fault("Set Google desktop credentials");
  const state = randomBytes(32).toString("hex"),
    verifier = randomBytes(48).toString("base64url");
  let redirect_uri = "";
  const server = createServer(async (req, res) => {
    if (!req.url?.startsWith("/?")) {
      res.writeHead(404).end();
      return;
    }
    const p = new URLSearchParams(req.url.slice(2));
    if (p.get("state") !== state || !p.get("code")) {
      res.writeHead(403).end();
      return;
    }
    server.close();
    try {
      const data = await exchange(
        env,
        {
          code: p.get("code")!,
          code_verifier: verifier,
          redirect_uri,
          grant_type: "authorization_code",
        },
        AbortSignal.timeout(15000),
      );
      if (!data.refresh_token) throw Error();
      save(data.refresh_token);
      res.end("Connected. Restart Jarvis.");
    } catch {
      res.end("Connection failed. Retry locally.");
    }
  }).listen(0, "127.0.0.1", () => {
    const a = server.address();
    if (!a || typeof a === "string") return;
    redirect_uri = "http://127.0.0.1:" + a.port;
    console.log(
      "Open in your personal browser",
      "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          client_id: env.GOOGLE_ID,
          redirect_uri,
          state,
          code_challenge_method: "S256",
          code_challenge: createHash("sha256")
            .update(verifier)
            .digest("base64url"),
          response_type: "code",
          access_type: "offline",
          prompt: "consent",
          scope:
            "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.events.readonly",
        }),
    );
  });
  setTimeout(() => server.close(), 300000).unref();
}
const clean = (x: unknown) =>
  String(x ?? "")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/https?:\/\//gi, "[link] ")
    .slice(0, 150);
export function adapters(env: Secrets): IntegrationAdapter {
  return async (name, signal) => {
    if (name === "GitHub") {
      if (!/^[\w-]+$/.test(env.GH_USER || ""))
        throw new Fault("GitHub disconnected");
      const gh = (path: string) =>
        request("https://api.github.com" + path, {
          signal,
          headers: env.GH_READ_TOKEN
            ? { authorization: "Bearer " + env.GH_READ_TOKEN }
            : {},
        });
      const repos: Json[] = await gh(
        (env.GH_READ_TOKEN
          ? "/user/repos?affiliation=owner&"
          : "/users/" + env.GH_USER + "/repos?") + "sort=pushed&per_page=10",
      );
      const lines: string[] = [];
      for (const r of repos
        .filter(
          (r) =>
            r.owner.login.toLowerCase() === env.GH_USER.toLowerCase() && r.size,
        )
        .slice(0, 3)) {
        const base = "/repos/" + env.GH_USER + "/" + encodeURIComponent(r.name);
        const commits = await gh(base + "/commits?per_page=2"),
          issues = await gh(base + "/issues?state=open&per_page=5");
        lines.push(
          clean(r.name) +
            " · " +
            r.pushed_at +
            " · " +
            clean(commits[0]?.commit.message) +
            " " +
            commits[0]?.html_url,
          ...issues.map(
            (i: Json) =>
              clean(r.name) +
              " · " +
              (i.pull_request ? "PR " : "Issue ") +
              clean(i.title) +
              " " +
              i.html_url,
          ),
        );
      }
      return lines;
    }
    if (!["Calendar", "Gmail"].includes(name) || !env.GOOGLE_REFRESH)
      throw new Fault("Google disconnected");
    const token = await exchange(
      env,
      { refresh_token: env.GOOGLE_REFRESH, grant_type: "refresh_token" },
      signal,
    );
    const get = (url: string) =>
      request(url, {
        signal,
        headers: { authorization: "Bearer " + token.access_token },
      });
    if (name === "Calendar") {
      const events = await get(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events?" +
          new URLSearchParams({
            singleEvents: "true",
            orderBy: "startTime",
            maxResults: "30",
            timeMin: new Date().toISOString(),
            timeMax: new Date(Date.now() + 7 * 86400000).toISOString(),
          }),
      );
      let end = 0;
      return events.items.map((i: Json) => {
        let start = i.start.dateTime || i.start.date,
          conflict = i.start.dateTime && Date.parse(start) < end;
        if (i.end.dateTime && i.transparency !== "transparent")
          end = Math.max(end, Date.parse(i.end.dateTime));
        return (
          (conflict ? "Conflict · " : "") +
          start +
          " " +
          clean(i.summary) +
          " " +
          i.htmlLink
        );
      });
    }
    const url = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
    const data = await get(
      url +
        "?maxResults=10&q=" +
        encodeURIComponent(
          'in:inbox {is:unread is:important subject:recruiter subject:interview subject:deadline subject:"action required"} newer_than:30d',
        ),
    );
    const lines = [];
    for (const { id } of data.messages ?? []) {
      const msg = await get(
        url +
          "/" +
          id +
          "?format=metadata&metadataHeaders=Subject&metadataHeaders=From",
      );
      const label = msg.payload.headers
        .map((h: Json) => clean(h.value))
        .join(" · ");
      lines.push(
        (msg.labelIds.includes("UNREAD") ? "Unread " : "") +
          (msg.labelIds.includes("IMPORTANT") ? "Important " : "") +
          (/deadline|due|action required|please/i.test(label)
            ? "Action · "
            : "") +
          label +
          " https://mail.google.com/mail/u/0/#all/" +
          msg.threadId,
      );
    }
    return lines.sort(
      (a, b) =>
        Number(/^Unread Important|Action ·/.test(b)) -
        Number(/^Unread Important|Action ·/.test(a)),
    );
  };
}
