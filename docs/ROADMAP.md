# What we’re building and why

The goal is fewer commitments that quietly slip. A useful assistant should tell the owner what changed, what remains uncertain and what must happen next. The [vision](../VISION.md) describes the destination. Each stage below has a test that can stop us from building the next one prematurely.

| Stage | Why | How | Evidence required |
|---|---|---|---|
| 0.1 · Local foundation | Keep working across restarts | One Node service, SQLite, explicit memory, bounded scheduler and usage ledger | Restart, budget and unauthorized sender tests |
| 0.2 · Follow-through | A proposed slot is not proof | Outcome history, timed review and owner confirmation | A missed review surfaces once. Simulation cannot close a task |
| 0.3 · Context and callbacks | An available slot may be unsuitable | Compare structured time, zone, pickup and fee. Rehearse consent and interruptions offline | Explain conflict and missing facts. Reject duplicate deliveries. Preserve owner offer |
| 0.4 · Resolve uncertainty | A conflict still leaves the user doing the negotiation | Rank multiple offers, model unavailable weekdays and draft the single most useful follow-up. Require review before changing rules | Changing Tuesday availability re-ranks saved alternatives and preserves original evidence |
| 0.5 · Reliable follow-up | A sleeping laptop or lost notification can hide a decision | Transactional outbox, idempotent retries, delivery history and retention | Crash between commit and send, recover without a second task |
| 0.6 · Mac workspaces | Reduce repeated setup | Preview app groups and arrange their windows | Verify each window and recover from a partial failure with a fake desktop first |
| Later · Controlled pilot | Learn whether real calls save effort safely | Start with mock audio and synthetic recipients. Evaluate consent, verified identity, limits and handoff before separate live authorization | No unapproved contact, unexpected spend or silent booking |

## Decide whether to keep investing

Run a 14-day comparison with equivalent personal tasks in Dots and Jarvis. Record time spent configuring and correcting each tool, net minutes saved, false alarms and unique catches with evidence. Continue if there is a consequential catch or 30 net minutes saved weekly and at most one false alarm per week. This experiment has not run. Cloud and device expansion wait for a measured need.

## Later channels and devices

- WhatsApp via a supported OpenClaw adapter or official business API after verifying platform eligibility, consent, template and session rules. Treat linked-device credentials as sensitive. Session expiry, account restrictions and duplicate webhooks require reconciliation. Verify numeric account ownership independently. Avoid a shared personal transcript.
- iMessage via an authorized Mac bridge with narrow Contacts, Messages or Automation permissions only when required. Avoid private API hacks, system-wide database grants and disabling SIP. Keep Apple credentials local. A sleeping Mac breaks availability. Prefer Shortcuts if permissions are too broad.
- Start iOS Shortcuts and Watch with explicit push-to-talk and short-lived device grants. AirPods are audio input through the paired OS. Omi needs opt-in capture indicators, bystander consent, redaction and deletion controls. No ambient recording.
- Home Assistant begins with allowlisted sensor reads on an outbound bridge. Require separate approval for future actions. Move the same process to a dedicated Mac mini only after draining the old poller and verifying backup and ledger. Benchmark local inference separately against memory limits. Add a read-only adapter for the owner’s travel project with per-trip consent before any booking tools.
- Cloudflare migration boundaries and offline recovery are in ARCHITECTURE.md. No deployment this sprint.

## Future telephony design only

The [OpenClaw Voice Call plugin](https://docs.openclaw.ai/plugins/voice-call) runs inside the gateway and documents mock, Twilio, Plivo and Telnyx. Begin with mock only, verified events and fake media. Before a dedicated assistant number, enforce allowlisted recipients, verified callback signatures, replay prevention, opt-outs, permitted time windows and jurisdiction-specific calling and recording review. Caller ID alone cannot authenticate sensitive requests. Always disclose the AI identity on answer. Log consent scope and time. Default to no recording and end or transfer on refusal. No numbers purchased or calls enabled.

A future Twilio Media Streams bridge would handle inbound calls and explicitly authorized outbound calls. Test audio frame ordering, streaming speech recognition, natural synthesis, interruption by cancelling generation and flushing playback, silence timeout, warm human escalation and provider-specific transfer support. Validate transfer independently. Reserve carrier, ASR, synthesis and inference spend before answering or dialing, enforce a time cap and reconcile receipts. Store a consented minimal outcome summary and proposed follow-up task with call ID as deduplication key. Never start a second channel or call on a transcript instruction.
