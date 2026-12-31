# Sprint archive · 2026-12-30 · V0.2 local preview

**Goal.** Get from a request to a verified result across interruptions. [Dots already supports ongoing tasks](https://learn.chatgpt.com/docs/dots/tasks-and-memory). Our hypothesis is that an explicit record of constraints, offers, evidence and unresolved decisions prevents premature closure. No comparative advantage has been measured.

**Working today.** Read README.md for a five-minute demo. Task status and review time live in SQLite tasks. The additive outcome_events table records facts and transitions. src/outcomes.ts handles commands before model routing. src/core.ts runs overdue reviews once and includes blockers in briefings. src/main.ts protects the API and prevents ordinary recurring schedules from replacing outcome reviews. src/ui.tsx contains the controls. test.ts runs without credentials. Run npm run status, npm start and npm run login as needed.

**Limits.** Context is explicit text with the latest ten events in /context and full history in Tasks. Offers are entered by the owner. Constraints are not automatically compared. One pending review per outcome. Quiet hours suppress notifications. No delivery outbox. Dashboard evidence is an owner assertion, not provider verification. Rehearsal is scripted text, not audio or OpenClaw. No live dialing, calendar writes, messages to third parties, booking, payments or recording. Personal integrations remain unverified except public GitHub. See [phone plan](PHONE.md) and [prior evidence](SPRINT-01.md).

**Evidence.** Strict production build and 21/21 tests passed. Isolated Chrome mobile flow at 390 px exercised create → rehearse → offer → confirm. No paid inference or telephone spend for this work. Resource figures in Sprint 1 have not been rerun. Public README-only update verified at 5832dfe. No remote on this private checkout.

## Next chat · first implementation task

Write a failing test for a garage offering 10 AM when the owner needs after 3 PM and same-day pickup. Build structured, editable constraints and offer fields (time, IANA zone, pickup, fees), preserving old text. Return conflict, unknown or compatible with reasons. Unknown pickup must trigger a question. Even a compatible slot stays open until owner confirmation. Show the comparison in Tasks and /context. Keep free text and fixtures offline. Test restarts, DST, changed constraints and ordinary scheduled tasks. Then add a local simulated call transport with an explicit consent state and scripted callbacks. No live provider activation. Estimate 2–3 focused days for comparison and fixtures.

**Value test.** For 14 days compare equivalent responsibilities with Dots. Log missed commitments, first useful alert, false alarms, maintenance and net minutes saved. Target one consequential unique catch or 30 net minutes saved weekly with at most one false alarm per week. No experiment has been run yet.

**Handoff rule.** Update this file in place after every sprint. Move superseded detail to dated notes. Preserve owner data. Publication rules changed in Sprint 3. See AGENTS.md.
