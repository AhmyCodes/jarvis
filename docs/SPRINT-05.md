# Start here · V0.5 · 2026-12-30

Read [README](../README.md), [phone boundaries](PHONE.md) and the [Mac guide](COMPANION.md). Priority is everyday computer use and voice capture. [Sprint 4](SPRINT-04.md) · [Architecture lesson](learning/14-recovery-and-actions.md)

**Shipped** — One-shot reviews and notification intents commit together. Tasks shows recent delivery state. The optional Swift menu bar app supports two global shortcuts, on-device English dictation, clipboard handoff, local tasks and memories, app groups and window placement. An owner-only Unix socket supports a small set of local commands. No shell, autonomous UI navigation, remote control or always-on microphone.

**Evidence** — The crash test failed with zero notifications after restart and 31 existing tests passing. Final npm test passed 35/35. npm run build and native command fixtures passed. Verified local backup, restart, both shortcut registrations, socket and a real Calculator launch. In the installed panel, taught a temporary Calculator routine, ran it and removed it. On-device speech support was reported by the Mac. Microphone transcription, physical shortcut presses and Accessibility window placement still need owner-side verification. No paid inference, live calls or live message delivery tests. No measured productivity improvement yet.

**Limits** — macOS permission prompts and local speech assets can block dictation. Pasting is manual. Saved app groups are local preferences. No model training. Quiet periods defer one-shot notifications. Without a channel the dashboard remains the review surface. Pending notifications may deliver when a channel connects within 30 days. Failed or ambiguous deliveries need inspection. Recurring notices keep their prior behavior.

## Next chat · V0.6

Start with a failing acceptance test for a named workspace that opens two supported apps and places them side by side. Use a fake desktop first. Require a preview, explicit run, per-step verification, stop on permission denial, and no re-opening successful steps on retry. Test changed focus, stale targets and unsupported windows. Follow with a short owner-led dictation test and measure time saved against manual work. Keep OS grants separate from individual actions and cloud writes disabled.

Run npm test, npm run build and sh mac/build. Update decisions and archive this handoff. Follow AGENTS.md before publication.
