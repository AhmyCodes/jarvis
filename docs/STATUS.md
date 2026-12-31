# Start here · V0.9 verified Mac actions · 2026-12-31

Read [README](../README.md) and [phone guide](PHONE.md). [Previous handoff](SPRINT-09.md) · [Mac controls](COMPANION.md) · [Lesson](learning/18-verifying-actions.md) · [Decisions](DECISIONS.md)

**Resume prompt** — Continue JARVIS from docs/STATUS.md. Start with the acceptance test below. Work across the Mac, Telegram and memory in one release. Keep updates short. Use local fixtures, run all checks, refresh the handoff and publish reviewed source only when requested. Follow AGENTS.md.

**Current build** — Installed the signed companion, backed up SQLite and restarted the local service. Run Diagnostics in the panel. Stop dictation, check the hint and choose Run command. Tile two to four apps and confirm Run layout. Switching checks foreground identity. Placement checks target frames. A moved verified window retires the preview. The phone has a separate voice receipt and exact-text preference corrections with history. No paid AI, proactive sends, remote control, arbitrary shell or live calls.

**Evidence** — Reproduced stale preview reuse before fixing it. npm test passed 67/67, npm run build and sh mac/build passed. Isolated Chrome passed at 390 and 1280 px. The installed smoke test registered both shortcuts, checked the service and opened Calculator through Run command with synthetic recognized words. A synthetic Ogg note reached the summary in 5.3 seconds. Two idle companion samples showed 0.0% CPU and about 46 MB resident. No speed benchmark.

**Still unverified** — No eligible owner voice attempt observed at release check. Polling connected. Run npm run phone-status after a new note. Check Diagnostics in the normally launched app. The smoke process reported no Accessibility grant and microphone and speech access not yet requested. Leave grants to the owner. No live microphone or layout success claim.

**Next acceptance test** — Simulate restoring a completed layout after one app replaced its window. Reject the stale target before moving anything. Then build a local preview for undo, test recovery for rejected voice replies and verify corrections across restart. Use five matched manual and assisted layouts only on a stable desktop with owner-granted Accessibility. Keep the handoff short and archive the previous version.
