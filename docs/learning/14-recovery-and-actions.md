# Two kinds of reliability

```mermaid
flowchart LR
  V[Voice or typing] --> T[Editable text]
  T --> C[Copy and paste]
  T --> R[Owner clicks Run]
  R --> P[Swift command parser]
  P --> A[Launch apps or move a window]
  P --> S[Private Unix socket]
  S --> J[Local tasks and memory]
  D[Review due] --> X[One SQLite commit]
  X --> E[Outcome event]
  X --> O[Pending notification]
  O --> F[Delivery attempt]
  F --> G[Sent, rejected or uncertain]
```

**Follow a command.** In mac/Actions.swift an exact phrase becomes a typed action. In mac/main.swift the owner picks Copy or Run. A saved routine contains names from an allowlist. Even after loading it from preferences the parser checks those names again. src/companion.ts accepts a separate set of local data commands. Try tracing why a task containing “every hour” remains manual.

**Follow a reminder.** In src/outcomes.ts the review and pending item share one transaction. In src/outbox.ts the sender claims the row before awaiting the transport. A crash before the claim leaves work to do. A crash after the claim could mean the owner already got the message. Without a reliable receipt, replay could create a duplicate.

**Design exercise.** Suppose the first app opens but the second fails. Which observable fact would let you safely resume? Compare checking the running process with checking the requested window layout. Opening the app proves less than completing the user's goal.
