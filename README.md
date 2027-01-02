# JARVIS · Personal Intelligence

**What am I still responsible for that I’ve stopped thinking about?**

Jarvis is a local personal assistant for following a commitment through to a result. It keeps the original request, the available offers, what’s missing and the next decision together. [Read the vision](VISION.md) · [Build plan](docs/ROADMAP.md) · [Sprint handoff](docs/STATUS.md)

## What I’m building

Say a shop offers me a 10 a.m. appointment. I can only drop the car off after 3, and I need it back the same day. A week later, I want to ask “Where are we?” and get a useful answer.

> The shop offered 10 a.m. You can drop off after 3. Same-day pickup is still unconfirmed. Ask whether they can do both before you agree.

That’s an example using a saved offer. The shop hasn’t been contacted and nothing is booked. The part I want Jarvis to remember is why the offer didn’t work and which question is still open.

### How the pieces fit

| Piece | What it does |
| --- | --- |
| Telegram, Mac panel and dashboard | Give me different ways to ask a question, capture a task or review a proposed action. Each has its own controls. |
| TypeScript service on the Mac | Recognizes supported requests and routes them to the code that handles that job. |
| SQLite | Keeps tasks, preferences and a history of what happened so a restart doesn’t erase the commitment. |
| Scheduler | Checks what’s due while the service is running and brings unfinished work back for review. |
| Optional AI | Helps with language and planning. Each action still needs a tool, permission and a way to check the result. |

### What works today and what I’m testing

The public build below supports task capture, saved preferences, briefings, appointment comparisons and selected Mac actions. Core commands work without an AI key.

In a separate development build I’m testing a refund from promise to receipt. Jarvis asks how to count the business days, shows the deadline for approval and brings the refund back for review. I check whether the money arrived. The test uses fictional records and restarts the service mid-process to check for duplicate work.

The next milestone is a real commitment followed through to a verified result. Over two weeks I’ll also track what Jarvis caught, what it missed and how much time I spent correcting it.

## V0.9 · Work from the Mac panel

Press **Control–Option–J** and choose **Diagnostics**. Type **List apps** or dictate **Hey Jarvis, open Calculator** with **Control–Option–D**. Stop dictation, check the action hint and choose **Run command**. Try **Tile Notes, Safari and Calendar** for a preview, then choose **Run layout**. Clear stops remaining moves.

[Panel controls](docs/COMPANION.md) · [What counts as success](docs/learning/18-verifying-actions.md) · [Phone receipts and corrections](docs/PHONE.md)

## Talk to Jarvis

Ask **Hey Jarvis, give me my daily summary** or **What’s on my plate?** in the paired Telegram chat. Send **Add a task to check the schedule** or **Remember that I prefer afternoons** as text. Ask **What did you just save?** or **What do you remember about afternoons?** Use **Start over** to clear recent chat.

[Set up local English voice notes](docs/PHONE.md) · [How speech, memory and costs work](docs/learning/17-local-speech.md). The Mac panel now previews **Split Notes and Safari** without teaching a routine first.

## Pair an iPhone

[Create a private Telegram bot and pair it on your Mac](docs/PHONE.md). Run `npm run pair` from the project root. Enter the bot token only in the secure local dialog. The default is direct replies only. Use keyboard dictation for text commands. No AI key required for commands. Open-ended model replies remain disconnected by default. Local speech works independently.

From your phone, dictate **Jarvis, capture review the workspace test** with the keyboard microphone. Send `/inbox` for open manual tasks. Check **Connections** on the Mac for last poll and reply status. Try `/project demo r1 p1` for a zero-cost, simulation-only preview. [How Jarvis handles a request](docs/learning/16-phone-to-proposal.md).

Workspace now attempts one corrective resize and explains full-screen stops. [How to use the panel](docs/COMPANION.md).

## Dictate and arrange a workspace

Teach a pair with **Teach split demo to open Notes and Safari**. Run **Workspace split demo** to preview. Choose **Run layout** to place and verify each window. **Start split demo** still only opens the apps. [How to use it](docs/COMPANION.md) · [How to build safer actions](docs/learning/15-computer-use.md)

With an optional configured private Telegram bot, **/capture review the project tests** saves a manual task. The phone cannot drive the Mac. [Phone instructions and limits](docs/PHONE.md).

## Reach Jarvis from another Mac app

[Build and use the Mac companion](docs/COMPANION.md). Press **Control–Option–J** for the panel or **Control–Option–D** for dictation. Review your words and choose **Copy text** or **Run command**. Try “Teach focus to open Calendar and Notes” followed by “Start focus”. The companion runs locally while open. Dictation needs macOS permission and on-device US English support.

One-shot reminders now survive a restart between the review and delivery. Check **Tasks → Reminder delivery history** for pending, failed or uncertain sends. [How command routing and recovery work](docs/learning/14-recovery-and-actions.md).

## Which appointment works now?

A garage offers Tuesday and Wednesday at 4 PM. Tuesday fills up. Mark Tuesday unavailable and save. Wednesday moves to the top. Clear Tuesday and both options are back in contention.

| When | Open | What to do |
|---|---|---|
| Start the day | Briefing | Check the leading option and next step. |
| A quote arrives | Tasks → Structured offer | Enter the time, zone, pickup and fee. Review any draft before asking manually. |
| Plans change | Appointment rules | Save unavailable weekdays. Expand Other offers to see why an option moved. |
| Waiting on someone | Set follow-up | Schedule one review. Use Confirm with evidence after actual confirmation. |

[See how the pieces fit](docs/learning/13-ranking.md). Local comparisons use explicit fields. No live dialing, messages to vendors, bookings, purchases or calendar writes.

## Run locally

Intel macOS is the tested target. The setup script bootstraps a project-local Intel Node runtime using npm. Use a trusted checkout and never put credentials in the project.

```sh
npm run setup
npm start
npm run login
```

Already running an earlier version? Run `npm run backup`, `npm run build`, `npm run restart` and `npm run login`. The dashboard uses localhost:3210. No cloud key is needed for this demo.

## Try the garage example

Open **Tasks → + Appointment**. Enter the objective and criteria. Expand **Appointment rules** and **Structured offer**. Or use dashboard chat, substituting the ID returned by the first command for 6.

```text
/appointment Garage | Same-day pickup, approve extra work
/rules 6 15:00 America/Los_Angeles same 100
/slot 6 2030-06-04T16:00 America/Los_Angeles ? 80
/slot 6 2030-06-04T16:00 America/Los_Angeles yes 80
/slot 6 2030-06-05T16:00 America/Los_Angeles yes 90
/rules 6 15:00 America/Los_Angeles same 100 Tue
/context 6
/rules 6 15:00 America/Los_Angeles same 100 none
```

Expect a pickup draft, then a correction for Tuesday. Wednesday leads when Tuesday is excluded. Restoring Tuesday makes it the earliest compatible time. History keeps the original quotes. Check actual availability before accepting.

Rules use strict local “after”, same or any pickup, an inclusive USD cap or any, and optional unavailable days such as Tue,Fri. Omit the days to preserve them or use none to clear. Offers use local date and time, IANA zone, yes/no/? pickup and a fee or ?. A new instant adds an option. The same instant updates it. A free-text /offer replaces all active options and keeps history.

Use **Simulated callback** to start an attempt, grant or decline simulated consent, and try another slot. [Callback walkthrough](docs/PHONE.md). Use `/wait 6 24h check for a reply` for a single reminder or `/cancel 6` to close practice without claiming success.

## Develop and continue

Run `npm test` and `npm run build`. In a new Codex chat in this project, say **Continue Jarvis from docs/STATUS.md. Write the next acceptance test first.**

[Operator guide](docs/SETUP.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Decisions](docs/DECISIONS.md) · [Learning journal](docs/learning)
