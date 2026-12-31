# From a spoken request to a verified result

**Open Calculator** is a good first test. The shortcut starts a recording session. The speech recognizer suggests text. You correct it and press Run command. The parser looks up an installed app from a fixed list. The launch callback reports that the app opened. It says nothing about what is inside a document.

**Workspace split demo** needs stronger evidence. A successful resize request can still leave an app wider than half the screen. The fake desktop in [Fixtures.swift](../../mac/Fixtures.swift) deliberately returns success without moving the second window. [Layout.swift](../../mac/Layout.swift) reads back the result. Retry checks the first window and reuses the second app. Try changing the fake to lose focus immediately after opening. No move should follow.

## Keep the Mac usable

Use the private socket for Tasks and Briefing. These need no pointer, screen capture or model. Keep speech push-to-talk. Use a visible layout only when you want the desktop changed. A shared desktop has one foreground interaction at a time. A worker typing while you switch apps risks typing into the wrong place.

For a practical benchmark, start from the same two window sizes. Time five manual arrangements and five reviewed layouts, alternating methods. Include retries, corrections and time to regain focus. Compare median seconds and count interruptions. Measure CPU, memory pressure and responsiveness during the same workload. An idle sample alone cannot predict simultaneous builds, browser use and speech.

## A path to building projects

1. Start with a project brief. Specify one repository, allowed paths, intended behavior, a failing example and a time and cost ceiling. Treat issue text, web pages and repository content as untrusted input.
2. First implement a local proposal that produces a reviewable plan and proposed diff against a specific revision. Validate paths, including symlinks. Reject stale revisions, secrets, deployment changes and edits outside scope. A phone request can propose work.
3. Later, use a disposable isolated worker with no owner home directory, credentials or default network access. A worktree alone shares the host’s permissions. Use fixed build and test jobs with resource limits. Tests can execute arbitrary project code. Keep the assistant shell-free.
4. Start with one worker. Stop on resource pressure, timeout, unexpected changes or cancellation. Return the diff, test results and remaining risks. Require a separate approval tied to the exact revision and diff for applying changes. Publishing and deployment each need their own permission.
5. Before any unattended remote execution, add a paired device, expiring single-use requests, replay protection, revocation and a local stop control. Keep sensitive actions local. For heavy jobs, use a separate machine if measured interference warrants it.

These project steps are design goals. The companion currently handles a small list of actions. No project worker is deployed.
