# Start here · V0.6 · 2026-12-30

Read [README](../README.md), [phone boundaries](PHONE.md) and the [Mac guide](COMPANION.md). [Previous sprint](SPRINT-05.md) · [Computer use lesson](learning/15-computer-use.md) · [Decisions](DECISIONS.md)

**Shipped** — A named pair has a separate preview, Run layout, geometry check and in-panel retry. Dictation has a level indicator, permission cancellation, stale-result protection and guidance for silence. Optional owner Telegram text /capture saves a manual task. No new listener, remote desktop execution, unattended project worker or cloud speech fallback on Mac.

**Evidence** — First native fixture failed to compile without Desktop and Workspace. First /capture test returned a model fixture answer. Final npm test passed 36/36, npm run build and sh mac/build passed. Synthetic Swift checks cover focus and permission loss, stale windows, rejected geometry, retry, cancellation and speech state. Signed local build installed. Database backed up, service restarted and private socket returned Online. Owner verified Control–Option–D, accurate on-device transcription and reviewed Calculator launch. Real Notes and Safari layout passed after enabling Accessibility, returning focus, exiting Safari full screen and retrying placement. Both frames verified. No live Telegram, paid inference, phone calls or cloud integration tests. No measured productivity gain.

**Limits** — Dictation is US English and stops at 45 seconds. Manual paste. An OS grant can need renewal after a rebuild. Layout may leave partial changes. Old Start and single-window commands remain independent. Pending notices can deliver when a channel connects. Read the phone guide before setup.

## Next acceptance test

First reproduce an app clamping its size until after the move. Test one bounded corrective resize with fresh focus and target checks, plus a specific full-screen stop reason. Then use a synthetic project brief captured from the phone. Show the owner a local proposal with project, allowed files, test and budget. Reject stale revisions, replay, paths outside scope and instructions embedded in task text. Prove the proposal performs no file or shell actions. Measure five manual versus assisted layouts, including retries and interruptions. Run npm test, npm run build and sh mac/build. Archive this handoff and follow AGENTS.md before publication.
