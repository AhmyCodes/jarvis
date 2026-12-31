# Start here · V0.4 · 2026-12-30

**Daily flow** — Read the first option in the briefing. In Tasks, check the reason and expand Other offers only when needed. Change unavailable days in Appointment rules and save. If details are missing, review the draft and ask manually. Use Set follow-up while waiting. Confirm with evidence only after receiving real confirmation. [Try the example](../README.md) · [Phone boundaries](PHONE.md) · [Roadmap](ROADMAP.md)

**Shipped** — The dashboard, briefing and /context share one comparison. Owner weekdays follow the saved rule zone. Compatible options lead, then unknowns, then conflicts. Earliest instant wins within each group. Re-entering the same instant corrects its facts. History retains both events. A V0.3 slot loads without migration. [ADR 8](DECISIONS.md) · [Engineering walkthrough](learning/13-ranking.md)

**Sprint evidence** — The Tuesday test failed first with all 27 prior tests passing. Two more red tests covered question priority and restart. Corrected a mixed-format legacy fixture and added a fourth regression for missing rules and simulation isolation. Final npm test passed 31/31 and npm run build passed. Isolated Chrome exercised adding, correcting, excluding and restoring options. Checked horizontal fit at 390 and 1280 px. Local backup and restart succeeded. No live calls, external messages, bookings or paid inference. No new performance benchmark or measured time savings.

**Limits** — Same-instant quotes cannot coexist. Replacing options with text clears the active comparison. No individual removal, automatic expiry, calendar availability, travel checks, free-text extraction or provider verification. The owner must check availability and original notes. Scripted callbacks remain separate. No notification outbox yet. The 14-day comparison remains pending.

## Next chat · V0.5

Start with a failing test in test.ts. Schedule one outcome review, commit it, then simulate a crash before notification. Reopen SQLite and run two scheduler cycles with a fake sink. Require one review event, one durable outbox item and one successful delivery. Then exercise failed attempts, quiet hours, pause, retention and a crash after sending but before acknowledgment. Treat ambiguous delivery separately unless the sink supports idempotency. Keep recurring tasks unchanged and use synthetic recipients only.

Run npm test and npm run build. Archive this status separately and update decisions, learning notes and evidence. Follow AGENTS.md for publication. [Sprint 1](SPRINT-01.md) · [Sprint 2](SPRINT-02.md) · [Sprint 3](SPRINT-03.md)
