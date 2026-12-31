ADR 1. Use isolated Node 26 LTS for Intel and native SQLite. Keep shell defaults intact.

[Node LTS](https://nodejs.org/en/download) and [OpenClaw installation](https://docs.openclaw.ai/install) checked against the installed npm engine range. Built-in TypeScript stripping, SQLite, fetch, HTTP and node:test avoid native addon builds and redundant frameworks. Strict tsc checks types separately. React manages forms and conditional views, Vite builds static assets, plain CSS covers the small theme. Prettier is development only. The OpenAI SDK normalizes Responses and multipart uploads. Small fixed Google and GitHub REST calls avoid loading broad SDK clients. Revisit when pagination, more auth providers or generated API types justify the cost.

## ADR 2 · Isolated runtime
[Telegram](https://docs.openclaw.ai/channels/telegram) supports allowlists and long polling. [Message hooks](https://docs.openclaw.ai/plugins/hooks/messages) can intercept ordinary dispatch. That does not establish that all native commands, media processing, automation, retries and fallback providers pass through our atomic spending gate. No live proof of coverage was available. Keep OpenClaw installed for evaluation only, no gateway or provider credentials, plugins and tools disabled. Use one [Bot API](https://core.telegram.org/bots/api) poller. Replace it only after a native harness verifies every path under pause and zero budget. Stop the old consumer first.

## ADR 3 · Deterministic coordinator
One process and synchronous SQLite simplify the check-and-reserve boundary. Use a real transactional owner lease before adding replicas. Prefer FTS prefix search over embeddings until measured recall misses justify a second index. No LLM scheduler or tool planner. Unknown chat requires opt-in inference.

## ADR 4 · Bounded inference
Use [Luna](https://developers.openai.com/api/docs/models/gpt-6-luna) with low effort and 600 output tokens. Optional Terra only by explicit selection. Standard [text prices](https://developers.openai.com/api/docs/pricing) in USD per million input/output are 0.10/0.50 and 1/5 respectively. [Recorded transcription](https://developers.openai.com/api/docs/models/gpt-transcribe) costs $0.0045 per minute. Recheck rates before enabling. Reserve 20k input tokens for at most 4500 UTF-16 units plus instructions and the configured output ceiling. Round audio reservations up to minutes using Telegram duration. Settle on token counts or reported duration. Retain uncertain charges. There is no invoice reconciliation. Change the ledger before introducing tools, regional processing, fallback or new pricing.

## 2026-12-30 · Public vision, private implementation (superseded by ADR 7)
Publish only an independently authored vision README in AhmyCodes/jarvis. Never use that repository as a remote for this checkout. Recommend testing incremental value against Dots before additional platform investment.

## 2026-12-30 · ADR 5 · Evidence before closure
Use existing tasks for state and an append-only local event history for context. Commit each transition and its evidence together. One-shot reviews become owner decisions and cannot silently recur. A proposed slot or rehearsal has no authority to complete a task. Only an owner dashboard confirmation with nonempty evidence closes a successful outcome. This proves an assertion was recorded, not that a vendor confirmed it. Defer automatic negotiation until constraints are structured. See PHONE.md.

## ADR 6 · Compare structured inputs consistently

Use Node Temporal to interpret a local offer in its own zone and convert it to the owner's requested zone. Reject ambiguous or nonexistent local times. Evaluate time, pickup and maximum USD independently. Surface unknown facts even with a conflict. Preserve free text as owner context. A simulation has separate state and cannot update the real offer. This avoids paid inference and allows exact regression tests. Add model extraction only after a labeled evaluation shows a need and keep review before applying it.

## ADR 7 · Public source, private state

The owner authorized public source publication on 2026-12-30. This supersedes the vision-only policy. Review tracked paths explicitly. Local runtime, credentials, contact details and personal data stay outside Git. No implicit authorization for other external actions.

## ADR 8 · Recompute the recommendation from saved offers

Keep a list of active owner offers in the existing SQLite plan and keep the original commands in outcome history. Read the old single slot as a list of one. Write the new format on the next accepted change. Back up before upgrade because V0.3 cannot read the new list.

Use the instant as the identity within an appointment. A new quote at the same instant replaces its active facts even across time zones. This makes a correction easy but cannot distinguish two vendors at that instant. Use separate appointments for those. Free-text replacement still retires the whole list.

Compute the weekday and strict time cutoff after converting to the owner's rule zone. Sort by compatibility and then earliest instant. Price is a limit only. Preserve exclusions when old commands omit them. Require explicit edits to remove them. Ask about required pickup before a missing capped fee. The first option supplies at most one unsent question. A conflict remains visible even when it also has a question. Owner evidence is still required for completion.

## ADR 9 · One-shot delivery follows the review transaction

Key outbox rows by committed outcome event. A single scheduler claims before sending, retries known rejection at one and two minutes and treats an interrupted send as unknown. Only explicit rate-limit rejection is classified for retry in the existing Telegram adapter. A replacement review or offer supersedes pending work. Age out delivery metadata after 30 days, including undelivered items. Keep task evidence. The dashboard shows the latest 50 entries. Revisit the single-scheduler assumption before adding workers.

## ADR 10 · Owner-operated Mac actions

Use a separate native Swift app, explicit recording with on-device US English recognition and a reviewed command. Global shortcuts avoid tracking keyboard contents. The app can launch named apps, save named groups or request window placement. It cannot accept desktop actions from the network, the server or model output. The private socket accepts a narrow command set without a general router or model. macOS preferences hold routines separately from the Jarvis database backup. Permission prompts and operating system access remain under the owner's control.

## ADR 11 · Preview, apply and verify a pair of windows

Reuse a two-app routine through a distinct Workspace command so existing Start commands retain their meaning. Keep one attempt in the panel. Check focus, display, process and window identity, then read back geometry. Retry with the same targets while the preview survives. Require a new preview after a stale window. Avoid blind rollback because the owner may have changed the desktop. The original single-window commands still use their earlier checks.

## ADR 12 · Separate capture from authority

Block Run and Copy during permission checks and recording. Discard callbacks from obsolete recording sessions. Keep a short finalization interval. The input meter retains no audio. For the existing owner-only Telegram adapter, /capture creates a manual review task through the limited local parser. Never dispatch the captured objective as a command. This adds no remote path into the desktop. The broader Telegram command router remains available separately.

## ADR 13 · Bounded window correction

A resize before a move can be clamped. Read the geometry again and allow one size-only correction on the same verified target. Recheck focus, permission and identity. Stop on full screen. Never loop until success.

## ADR 14 · Owner pairing and conversational memory

Use a short-lived local challenge and require matching numeric private sender and chat IDs. Store the credential bundle in Keychain. Leave proactive notifications disabled by default. A verified chat grants access to assistant commands, not a desktop session. Pairing authenticates an account and cannot distinguish a stolen session.

Keep up to five short model exchanges per channel in RAM. Exclude them after 30 minutes of inactivity. Clear with /new, pause or restart. Explicit preferences and tasks persist separately. /chat bypasses command dispatch. Model text never becomes a command. See [OpenAI conversation state](https://developers.openai.com/api/docs/guides/conversation-state) for manual context management.

## ADR 15 · Verify phone delivery and keep scopes separate

Accept a five-minute challenge sent directly from one private Telegram account via a local QR start link or a typed pairing command. Multiple distinct updates from that account may carry the same challenge. Reject a competing account, repeated update ID or saturated backlog. The QR contains the temporary challenge, never the bot credential.

Drop stale messages older than 15 minutes and skip untrusted senders. Record acceptance only after checking the returned chat and message ID. Advance the cursor before reply delivery and record uncertainty instead of retrying an ambiguous send. A poll timestamp proves reachability only. Phone delivery needs confirmation on the receiving device. Keyboard dictation is sent as text. An optional cloud voice transcript can auto-dispatch only a small read-only list.

## ADR 16 · Keep project proposals synthetic and retries bounded

The demo uses exact revision, file, test and budget labels. A local transaction ties replay protection to its dashboard preview. A phone request cannot replace an existing owner decision. The Mac separately checks both position and size before a corrective resize. If it cannot verify the expected position, stop for review.

## ADR 17 · Preserve phone recovery state across restore

When restoring an older backup, keep the live bot cursor for each pairing, replay claims and the most recent reply outcome alongside spending records and settings. Preserve the backup’s task data. A previously acknowledged task may be missing from an older backup, so inspect the restored inbox before resuming. Never re-run a Telegram message to reconstruct missing work.

## ADR 18 · Separate transcription, conversation and authority

The paired phone can request fixed reads by voice. Other transcripts return for review. The owner sends reviewed text for manual tasks and explicit memory. Unmatched ordinary text goes to conversation only. Preserve explicit slash commands. A chat provider cannot enable speech uploads or desktop control. Reserve local speech seconds before download and keep failed reservations against the daily limit. The worker exits after one note.

Keep only an expiring item reference for conversational follow-ups. Read the current record again and exclude expired memory. Do not persist general chat as facts. A 60-minute freshness cutoff prevents old connector flags from driving the next recommendation.

## ADR 19 · Preview direct splits

Reuse the verified layout path for two allowlisted apps. Sample geometry only during placement. Stop when full-screen status cannot be established. The phone cannot invoke this path. No screen capture loop or remote input injection.

## ADR 20 · Verify outcomes and retire stale previews

A recognized transcript is a proposed command. Stop speech and require review. A failed recording blocks reuse of old text. Check app identity for launch, foreground process for switching, and actual position and size for placement. A changed target or a moved verified window invalidates the layout even if it later appears correct. Use bounded settling checks and cap microphone meter updates at ten per second. No idle screen capture or desktop polling.

## ADR 21 · Keep receipts and corrections scoped

Record only the latest eligible voice attempt’s time, result and reply state separately from general Telegram delivery. Preserve it during database restore. Require an active Telegram preference, matching ID and exact previous words for a text correction. Expire the old row and insert its replacement in one transaction. Clear stale chat only after commit. No automatic save from an audio transcript.
