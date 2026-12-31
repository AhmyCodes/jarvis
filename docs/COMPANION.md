# Jarvis on the Mac · V0.9

The menu bar panel accepts typed commands and push-to-talk dictation. This is a local Mac companion. It does not listen in the background or operate a phone.

## Start

From the checkout with macOS Command Line Tools installed, run the following after starting the current Jarvis service. Quit any older panel before replacing it.

```sh
sh mac/build
open ".runtime/Jarvis Companion.app"
```

The build compiles Swift, signs the local bundle ad hoc and runs the action fixtures. The app can be copied to your user Applications folder. Launch just one copy. Rebuilding may require fresh privacy grants. Startup at login is optional and is not configured here.

## What the buttons do

**Diagnostics** reads the current app’s permission and local English availability without prompting. Run **Status** separately to check the service. Telegram speech runs on the Mac through a separate decoder and does not use the Mac microphone.

**Dictate** starts capture. Stop and wait for the text. The hint explains what Run command recognizes. No command runs automatically. If no words arrive, edit, clear or dictate again before running. **Copy text** replaces the clipboard, closes the panel and leaves pasting to you. **Clear** discards the draft and cancels remaining moves. It cannot reverse a completed action.

| Try this | What Run command does |
|---|---|
| List apps | Show installed apps on the supported list |
| Open Calculator | Request launch or reuse and check the returned app |
| Switch to Safari | Require a single running instance, activate it and check the foreground app |
| Top left, Top right, Bottom left, Bottom right | Move the previous app’s focused window to a quarter and check its frame |
| Center window | Place the previous window at roughly 80 percent width and height |
| Tile Notes, Safari and Mail | Preview a tall left window and two stacked on the right |
| Tile Notes, Safari, Mail and Calendar | Preview a two-by-two grid in reading order |
| What’s on my plate? | Read open manual tasks |
| What do you remember about tea? | Return up to ten matching active memories |

App switching, opening and placement are separate actions. Some apps cannot fit a quarter of a display. A failed verification can leave an app partly moved. The panel never clicks through permission prompts.

## Quick split

Type **Split Notes and Safari** and choose **Run command** to preview. Check the display and left/right order before **Run layout**. Clear stops remaining work. Already moved windows stay put. Placement checks geometry after 80 ms and, if needed, again at 250 and 500 ms. Unknown full-screen state stops placement. The panel has no Telegram control path.

## Try one minute

1. Press **Control–Option–J** from any app or click **◈ Jarvis** in the menu bar. Type **Briefing** and click **Run command**.
2. Press **Control–Option–D**. On first use allow Microphone and Speech Recognition if you want dictation. Speak after Listening appears. Press the same shortcut again. The microphone stops after 45 seconds at the latest. Review the text.
3. For ordinary dictation choose **Copy text**, then **Command–V** in the destination. This replaces the local clipboard. Check the destination carefully. Jarvis does not press Send.
4. For commands choose **Run command**. Try **Teach focus to open Calendar and Notes**, then **Start focus**. Repeat Teach with a different list to correct it. **Routines** lists saved groups. **Forget routine focus** removes one.
5. For layout, open Jarvis from the app you want to move. Try **Left half**, **Right half** or **Maximize**. Window commands and workspace placement use Accessibility. Grant that broad permission in Privacy & Security only if comfortable. Some apps reject resizing.

| Say or type | Effect |
|---|---|
| Briefing or Tasks | Show local state in the panel |
| Task check the garage quote | Create a manual task without scheduling or contacting anyone |
| Remember I prefer afternoon appointments | Save a preference you can edit in Memory |
| Open Calculator and Calendar | Launch supported apps on the Mac |

**Help** shows examples. **List apps** checks installed paths. Groups accept up to five installed names. Routine names use English letters, spaces and digits. Commands and speech use English. Dictation requires US English on-device recognition. If unavailable, check the microphone and local speech assets or type. There is no cloud speech fallback. Open apps may have their own sync behavior.

## Try a workspace

1. Pick a new routine name. Teaching an existing name replaces its app list. Use **Teach split demo to open Notes and Safari**. Open ordinary resizable windows first if either app starts without a window.
2. Run **Workspace split demo**. Read which app goes on each side of the panel’s display. **Run layout** authorizes this attempt. Keep Jarvis focused until the result appears. An app may display existing documents when opened.
3. The panel checks all frames within two points. **Retry layout** reuses opened targets and checks completed steps. Preview again if a window closed or changed. **Clear** cancels pending steps and clears text. An open already requested may complete. No automatic rollback.
4. **Forget routine split demo** deletes the group. It leaves the windows where they are.

Use two to four distinct supported apps for a workspace. Split requires two. Tile accepts two to four. Dialogs, minimum sizes, multiple Spaces, hidden windows and full-screen apps may prevent placement. A retry after the panel closes needs a fresh preview. Start remains a launch-only shortcut.

### If the split stops

- **Allow Accessibility** — In System Settings → Privacy & Security → Accessibility, enable the installed Jarvis Companion only if you accept broad UI access. Authenticate locally. Return to the panel before retrying.
- **Focus or display changed** — Click the Jarvis panel on the intended display. Keep it in front while it works.
- **Cannot move** — Check whether the app’s View menu says Exit Full Screen. Exit full screen manually if you want to resize that window. Dismiss any dialog yourself.
- **Did not fit** — Jarvis now tries one corrective resize after the move, checking the target, focus and permissions again. A changed target or drift of a verified window invalidates the preview. Run the command again for a new preview. If it still fails, check minimum width and screen space. A checkmark means the frame was verified. Repeating Run command instead creates a new preview.

## Check dictation

Press **Control–Option–D**, wait for Listening and say **Open Calculator**. The bars indicate sound level. Stop with the same shortcut, check the words and choose **Run command**. For prose, try a sentence, stop, edit and choose **Copy text**. Paste manually in a safe field. Clear an old draft before starting unrelated dictation. Dictation appends to a draft and replaces the previous run command when words arrive.

If the bars stay flat, check the input device and mute in Sound settings. With moving bars but no words, check Speech Recognition access and US English on-device availability. After a rebuild, check grants for the installed copy. Quit duplicate panels if a shortcut fails. Dictation never runs the transcript on its own.

## What improves

A routine changes when you explicitly teach it. Memory is searchable context. A remembered sentence does not automatically become a scheduling rule. Use Appointment rules to change rankings. No model trains on your desktop or records your corrections. To evaluate a routine, compare the time for five manual runs with five assisted runs, including correction time. Retire routines that cost more than they save.

## Stop and troubleshoot

Closing the panel stops capture. Quit Jarvis panel disables both shortcuts. Server pause blocks the local data commands and scheduler. Independent panel actions such as opening Calculator still work. Quit the panel separately to stop it. Check npm run status if the panel cannot reach the service. A private owner directory is required for the Unix socket. No external port is opened for the companion. The optional --smoke binary argument checks shortcut registration and service status and really opens Calculator. Run it only with the panel closed and the service online.
