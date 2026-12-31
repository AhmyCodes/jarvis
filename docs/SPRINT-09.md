# Start here · V0.8 local voice and conversation · 2026-12-31

Read [README](../README.md), [phone setup](PHONE.md) and [Mac guide](COMPANION.md). [Previous handoff](SPRINT-08.md) · [Speech, memory and cost lesson](learning/17-local-speech.md) · [Decisions](DECISIONS.md)

**Scope** — Private owner replies only. Local English Telegram voice notes, bounded natural phrasing, on-demand summary, manual tasks and explicit memory. Voice writes require reviewed text. Keep proactive sends, paid AI, pending writes, shell capabilities, remote desktop and live calls off. Independent local Mac preview for two allowlisted apps.

**Evidence** — The requested fake-clock summary initially reached the disconnected model fallback. A test also exposed that a chat key could enable audio upload. Both now pass. npm test passed 63/63, npm run build passed and sh mac/build passed native fixtures. The speech setup script verified the model checksum. A synthetic English Ogg/Opus sample transcribed correctly. Three in-memory Telegram handler runs with real local decoding and a fake download produced the summary in 4.61–4.67 seconds each. A separate timed process peaked near 263 MiB. No live inference charges.

**Live checks** — Backed up SQLite, restarted the service and verified a fresh Telegram poll with proactive notifications off. Installed and launched the signed companion. No real owner voice note or live window placement confirmed in this release. Rebuilt apps may require renewed Accessibility approval. No live layout speed claim. Keyboard dictation and voice notes are different paths.

**Next acceptance test** — Use a fake desktop where the first window drifts while the second settles. Require a safe stop and a fresh preview before recovery. Test ambiguous references and memory corrections with synthetic records before adding more writes. Verify owner voice recognition on the phone. Benchmark five assisted versus manual layouts only with stable starting conditions and owner-granted Accessibility. Run npm test, npm run build and sh mac/build. Archive this handoff and follow AGENTS.md.
