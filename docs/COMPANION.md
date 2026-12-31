# Jarvis on the Mac · V0.5

The menu bar panel accepts typed commands and push-to-talk dictation. This is a local Mac companion. It does not listen in the background or operate a phone.

## Start

From the checkout with macOS Command Line Tools installed, run the following after starting the current Jarvis service. Quit any older panel before replacing it.

```sh
sh mac/build
open ".runtime/Jarvis Companion.app"
```

The build compiles Swift, signs the local bundle ad hoc and runs the action fixtures. The app can be copied to your user Applications folder. Launch just one copy. Rebuilding may require fresh privacy grants. Startup at login is optional and is not configured here.

## Try one minute

1. Press **Control–Option–J** from any app or click **◈ Jarvis** in the menu bar. Type **Briefing** and click **Run command**.
2. Press **Control–Option–D**. On first use allow Microphone and Speech Recognition if you want dictation. Speak after Listening appears. Press the same shortcut again. The microphone stops after 45 seconds at the latest. Review the text.
3. For ordinary dictation choose **Copy text**, then **Command–V** in the destination. This replaces the local clipboard. Check the destination carefully. Jarvis does not press Send.
4. For commands choose **Run command**. Try **Teach focus to open Calendar and Notes**, then **Start focus**. Repeat Teach with a different list to correct it. **Routines** lists saved groups. **Forget routine focus** removes one.
5. For layout, open Jarvis from the app you want to move. Try **Left half**, **Right half** or **Maximize**. Only this feature uses Accessibility. Grant that broad permission in Privacy & Security only if comfortable. Some apps reject resizing.

| Say or type | Effect |
|---|---|
| Briefing or Tasks | Show local state in the panel |
| Task check the garage quote | Create a manual task without scheduling or contacting anyone |
| Remember I prefer afternoon appointments | Save a preference you can edit in Memory |
| Open Calculator and Calendar | Launch supported apps on the Mac |

**Help** lists supported apps. Groups accept up to five installed names. Routine names use English letters, spaces and digits. Commands and speech use English. Dictation requires US English on-device recognition. If unavailable, check the microphone and local speech assets or type. There is no cloud speech fallback. Open apps may have their own sync behavior.

## What improves

A routine changes when you explicitly teach it. Memory is searchable context. A remembered sentence does not automatically become a scheduling rule. Use Appointment rules to change rankings. No model trains on your desktop or records your corrections. To evaluate a routine, compare the time for five manual runs with five assisted runs, including correction time. Retire routines that cost more than they save.

## Stop and troubleshoot

Closing the panel stops capture. Quit Jarvis panel disables both shortcuts. Server pause blocks the local data commands and scheduler. Independent panel actions such as opening Calculator still work. Quit the panel separately to stop it. Check npm run status if the panel cannot reach the service. A private owner directory is required for the Unix socket. No external port is opened for the companion. The optional --smoke binary argument checks shortcut registration and service status and really opens Calculator. Run it only with the panel closed and the service online.
