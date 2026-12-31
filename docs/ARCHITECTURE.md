# Execution model

```text
Browser → loopback session ─┐
Terminal → admin bearer ────┼→ Jarvis.ask → explicit local commands → Store
Telegram → private ID → seen┘       └→ paid → reservation → provider
                    └→ voice → paid → transcript → read-only phrase or review
15 s timer → tick → due row → read adapter → snapshot → briefing / notice
```

**src/main.ts** owns process lifecycle, HTTP sessions, CLI, Keychain and initialization. **src/channel.ts** implements Telegram and ModelProvider. A private numeric user and chat must both match one configured owner. The CLI bearer and login session represent the same local principal. Telegram and dashboard share tasks and explicit memory. Each channel keeps up to five short inference exchanges in RAM, excluded after 30 minutes of inactivity. There is no display-name matching, automatic identity linking or shared transcript.

**src/core.ts** coordinates intent, policy, spending, notification and scheduling. Text is routed once. The model cannot invoke the router. Explicit memory is confirmed by the owner command. No inference creates memories. Review commands and goals persist as task objectives. A schedule selects recurring checks. Completion is owner-declared, while successful runs mean only that a check ran. One proposal slot holds a pending local decision. It has no execution capability. Reviews, goals, reminders and commitments currently share the task schema. Precise deadlines, outcomes and richer responsibility types belong in the next migration.

**src/store.ts** combines MemoryStore, TaskStore and UsageLedger. FTS5 indexes content and category. The database, not timer handles or chat history, owns due times. One synchronous connection handles writes. No await separates the spending check and reservation. One server owns the loopback port and runs one serial scheduler and one inference. tick checks up to two due rows each cycle and schedules the next run from actual recovery time. Transient failures retry after one and two minutes before blocking until normal cadence. Credential failures skip immediate retry. No missed run is backdated. No browser is needed for operation.

**src/read.ts** uses fixed API hosts, read-only GETs and an OAuth token POST. Gmail reads at most ten recent metadata records, prioritizing important unread and action-like subjects. Calendar checks up to 30 ongoing or upcoming primary events over seven days and detects timed overlaps. GitHub samples three recently pushed nonempty owner repos from ten candidates, the latest commit and up to five issues including PRs each. No completeness guarantee. **src/ui.tsx** reads actual state and sends commands. **test.ts** exercises local behavior without credentials.

## Cloud replacement boundary

Retain the command rules, normalized evidence, provider and channel contracts. Replace synchronous SQL calls with a per-owner Durable Object transaction interface and alarms or scheduled Workers. A Worker authenticates webhook deliveries and verifies a channel-specific identity mapping before dispatch. Create mappings by challenge plus owner confirmation. Require re-verification after revocation. Keep channel trust and transcript keys separate. Add an explicit consented conversation handoff ID. Transport envelopes should include stable message ID, owner, channel, media type, attachment expiry, approval scope, delivery receipt and retry status.

A future cloud coordinator owns goals, refresh tokens, API reads, memory, notifications and scheduling. Store (responsibility, due instant) as an idempotency key, claim a short lease with monotonically increasing fencing token, commit result and outbox atomically and reject stale completions. An offline device reconnects outbound with a registered per-device key, receives allowlisted signed operations only and acknowledges by operation ID. Revoke device keys server-side and expire outstanding leases. DeviceExecutor currently has no enabled operations. Keychain, launchd and local hardware remain Mac-specific. Replace or host OpenClaw separately if needed. Do not assume a Node gateway runs in Workers. No cloud resources created.

## Review and interview

Follow a single assignment from ask → add → tick → read → log. Compare the durable due time against the ephemeral running flag. Try scheduling a one-minute review, pausing it and restarting. Then run the injected-content test and add a malicious subject fixture. A realistic incident is expired Google access. Inspect Connections and Activity for expired vs network failures, reconnect locally, restart and run one check. Never paste a token into logs.

Can two callers reserve the last cent? What if Telegram delivery succeeds just before a crash? Why can a successful read still produce an incomplete briefing? In an interview explain the single-writer invariant, bounded recovery and privilege boundary first. Describe which invariants need a transaction or fencing token when a second worker appears.
