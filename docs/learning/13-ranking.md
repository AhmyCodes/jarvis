# Why Wednesday wins

Try the [garage example](../../README.md). Before you save the Tuesday exclusion, predict which records should change. Only the rules and their history need a write. The offers stay put.

```mermaid
flowchart TD
  A[Tasks or chat] --> B[Validate owner input]
  B --> C[SQLite transaction]
  C --> D[Active rules and offers]
  C --> E[History of changes]
  D --> F[Convert to owner time and rank]
  F --> G[Briefing shows first choice]
  F --> H[Tasks shows alternatives and next step]
  H --> I[Owner reviews and supplies evidence]
  I --> J[Completed]
  S[Offline callback] --> K[Separate simulation state]
  K --> E
```

## Trace a change

1. In [ui.tsx](../../src/ui.tsx), ticking Tue changes the form. Save rules sends the command. A checkbox alone cannot change persistent data.
2. In [appointments.ts](../../src/appointments.ts), appointmentChange validates input. In [outcomes.ts](../../src/outcomes.ts), atomic commits the plan and its event together. A failure rolls both back.
3. In assess, a Monday 00:30 UTC offer can still be Sunday in California. Convert first, then check the weekday. reviewOffers orders by status and instant. Saving Wednesday first should make no difference.
4. [core.ts](../../src/core.ts) asks for one line plus the next step. [main.ts](../../src/main.ts) sends all rows to Tasks. Both use the same function. Storing a separate winner would require invalidating it whenever the owner edited a rule.

**Exercise** — Imagine two garages offering Tuesday at 4 PM. The current identity merges those quotes. Sketch a test where both must survive and a correction changes only one. Which stable identifier would you add? Would you trust the fee as part of that identifier if the fee can change?

**Measure the benefit** — During the 14-day comparison, record time spent entering and correcting offers as well as minutes saved. Count a catch only when you can explain what slipped in the other workflow. Keep the log private.
