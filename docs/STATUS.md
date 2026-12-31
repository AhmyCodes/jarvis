# Start here · V0.3 · 2026-12-30

**Current goal** — Compare an offer against the owner’s constraints and rehearse a callback without losing context or confusing a simulation with a booking. Read [README](../README.md), [phone flow](PHONE.md) and [build plan](ROADMAP.md).

**Implemented** — src/appointments.ts validates structured local times, IANA zones, pickup and USD fees. src/outcomes.ts commits plan updates or simulated events with history. src/core.ts surfaces comparisons. src/main.ts and src/ui.tsx serve editable controls. The existing SQLite kv table stores plan and simulation keys. No schema migration or new package. Changing rules recomputes the owner offer. Text offers clear obsolete structured offers. Simulation cannot change owner evidence.

**Evidence** — Four new acceptance tests initially failed while 21 existing tests passed. With implementation and two additional regressions, npm test passed 27/27 and npm run build passed. An isolated Chrome exercise at 390 px created an appointment, saved rules, compared an offer and simulated start, consent, hold, resume and end. No paid model calls or real phone calls in this exercise. No new resource benchmark. Public source authorized. Keep data, credentials and local runtime out of Git.

**Limitations** — One structured offer per appointment. Free text is preserved but not checked. No calendar availability, travel time, date freshness or automatic preference extraction. Simulation uses manually supplied text events. Owner evidence is an assertion. No real calling, negotiation, booking, provider verification or notification outbox. The comparative value test is pending.

## Next chat · V0.4

Start with a failing test in test.ts. Save two compatible offers, exclude Tuesday, and prove that Wednesday wins while Tuesday remains in history. Restore Tuesday and verify both offers are reconsidered. Then model weekday exclusions in owner time, rank alternatives deterministically, and draft one follow-up for missing pickup or fees. Keep owner approval mandatory. Test DST, restarts, unknown inputs and unchanged recurring tasks. No live transport. Estimate 2–3 focused days.

Run npm test and npm run build. Update this page and DECISIONS.md. Archive older evidence separately. [Sprint 1](SPRINT-01.md) · [Sprint 2](SPRINT-02.md)
