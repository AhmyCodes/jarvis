Initial target was Intel macOS. Node and OpenClaw were isolated in the project.

# V0.1 sprint handoff · 2026-12-25

**Product.** Local core running. Use npm start then npm run login. Ask “Where are we?”, store a preference or create a recurring review. Personal profile seeded outside Git. No paid credentials, fictional production records, cloud deployment, publishing, service installation or power changes.

| Milestone | Evidence | Pending / risk |
|---|---|---|
| 0 | Empty checkout inspected. Local Node 26.15.1 x64 verified. | No global version change. |
| 1 | OpenClaw 2026.12.21 isolated CLI installed with lifecycle scripts disabled. Audit after permission fix 0 critical, 1 warning, 1 info. Local command conversation works. | Gateway offline. No verified native metering across all routes. No live model conversation or Telegram. |
| 2 | FTS5 and durable tasks survived process restart. Briefing distinguishes unavailable and no matches. | Pattern-based language, manual completion, no semantic search. |
| 3 | Recovery, backoff, duplicate prevention, pause across restart, mock approval and costs tested. | Single process. No exactly-once delivery. Quiet notifications skipped. |
| 4 | Live unauthenticated GitHub read yielded three records. Calendar overlap and Gmail metadata fixtures passed. | Personal Google credentials, consent and live refresh needed. Private GitHub token optional and untested. |
| 5 | Mock Telegram voice to briefing, unauthorized/group rejection, voice bounds, mock inference and budgets passed. | Bot token, numeric owner ID and OpenAI project key required. Audio duration and rates need reconciliation. |
| 6 | Six sections navigated in Chrome at 1280×850 and 390×850 with matching document widths. Dashboard chat returned briefing. Login opened browser. | Mobile viewport only. Activity view shows 150 actions and 60 usage rows. |
| 7 | Setup, strict build, 18/18 node:test, normal dependency audit zero known vulnerabilities. Verified loopback, 401 denial, CSRF, login replay, backup, isolated restore, pause/restart/resume. Optional plist lint passed. | LaunchAgent not loaded. OpenClaw CLI profile audit separate from app dependency audit. No endurance test. |

**Resources.** macOS ps once per second for 31 samples on the Node server. Repeat idle average 103314 KiB (100.9 MiB) RSS and 0.35% CPU. Peak sampled CPU 8.7%, briefly above 3%, mean below sustained target. 200 authenticated state requests sampled every fourth request peaked at 101000 KiB (98.6 MiB) RSS. Earlier run 102.2 MiB idle and 102.1 MiB active. Independent windows and memory reclamation can make active samples lower. Excludes browser, build, CLI, offline gateway and live model/audio. No measured sustained miss.

**Costs.** Zero paid requests in live ledger. Routine checks use no paid model. At standard rates 600 monthly Luna calls × (1000 input + 300 output tokens) cost $0.15. Thirty voice minutes add $0.135, about $0.29 total. Excludes taxes, third-party charges and unconfirmed reservations. Defaults $0.50/day and $10/month are local estimates. No provider billing access.

**Known gaps.** One proposal, no external execution. Gmail subject heuristics cannot extract body-level deadlines. Calendar excludes past events and all-day conflict detection. Repo matching can miss a private project. Unknown requests go to the configured model without tools. Ambiguous or nonexistent DST hours need further testing. Missed checks collapse per responsibility. No durable delivery outbox or automatic history cleanup. Voice trusts Telegram duration. Profile and one prior channel turn may accompany chat input.

**Learning.** See ARCHITECTURE.md for flow, exercises, diagnosis and interview questions. Start with src/core.ts, src/store.ts, src/channel.ts and test.ts. Read learning/07-durable-execution.md before adding concurrency.

**Next sprint.** Estimate 3–5 focused days after access. Follow ROADMAP.md. Verify scopes and live billing first. Use a dedicated test bot and synthetic messages. Prioritize a durable outbox, evidence per run, deadlines, retention and proving OpenClaw hook coverage. Re-run npm test and npm run build.

## 2026-12-30 · Product review
Verified public AhmyCodes/jarvis contains only README.md, byte-matched to the vision. No local remote added. Tests 18/18 and build passed. [Dots already handles recurring work and notes](https://learn.chatgpt.com/docs/dots/tasks-and-memory). Proposed 14-day comparison on personal project follow-through. Give both systems identical issues and deadlines. Log first useful alert, missed commitments, false alarms, time spent checking and maintenance. Continue if one consequential unique catch or 30 net minutes saved weekly, at most one false alarm per week. No comparative results yet.
