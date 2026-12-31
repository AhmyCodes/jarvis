# JARVIS · Personal Intelligence

**What am I still responsible for that I’ve stopped thinking about?**

Jarvis is a local personal assistant for following a commitment through to a result. It keeps the original request, the latest offer, what’s missing and the next decision together. [Read the vision](VISION.md) · [Build plan](docs/ROADMAP.md) · [Sprint handoff](docs/STATUS.md)

## V0.3 · Test the offer before accepting it

Imagine a garage offers 10 AM. You need after 3 PM, same-day pickup and a price under a limit. Jarvis flags the time conflict and still asks about missing pickup details. It rechecks the offer when you change your rules. Even a compatible offer stays open until you supply confirmation.

The callback simulator runs locally with scripted text. No live dialing, recording, booking, purchases or calendar writes. The comparisons use explicit fields. Notes like “avoid Tuesdays” still need manual review.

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
/slot 6 2030-06-03T10:00 America/Los_Angeles ? 80
/context 6
/slot 6 2030-06-03T16:00 America/Los_Angeles yes 80
```

Expect **Conflict** with a pickup question, then **Compatible**. Rules use strict local “after”, same or any pickup and an inclusive maximum in USD or any. Offers use a date and time, IANA zone, yes/no/? pickup and a fee or ?. A conflicting slot takes precedence over unanswered questions. Neither result books the appointment.

Use **Simulated callback** to start an attempt, grant or decline simulated consent, and try another slot. [Callback walkthrough](docs/PHONE.md). Use `/wait 6 24h check for a reply` for a single reminder or `/cancel 6` to close practice without claiming success.

## Develop and continue

Run `npm test` and `npm run build`. In a new Codex chat in this project, say **Continue Jarvis from docs/STATUS.md. Write the next acceptance test first.**

[Operator guide](docs/SETUP.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Decisions](docs/DECISIONS.md) · [Learning journal](docs/learning)
