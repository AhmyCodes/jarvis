# Pair your iPhone · V0.9

1. In Telegram on your iPhone open the verified [@BotFather](https://t.me/BotFather). Tap Start and send `/newbot`. Choose a display name and an available username ending in `bot`. Use a new dedicated bot.
2. Keep the token private. Send `/setjoingroups` to BotFather, select your bot and choose Disable. Open the new bot’s private chat and tap Start. It cannot answer yet.
3. On the Mac, run `npm run pair` in the checkout. Enter only the token in the secure dialog. Use a trusted device and clear any clipboard copy. Never paste a token into chat, commands or Git.
4. Check the bot username shown on your Mac. Scan the QR with iPhone Camera, open Telegram and tap Start. Alternatively, send the exact displayed `/pair` line in the bot’s private chat. Use one method, once, within five minutes. Click Verify on the Mac after sending. The QR is a [Telegram start link](https://core.telegram.org/bots/features#deep-linking) with a temporary code. Keep it private. If no match appears, check that you sent the message to your own bot rather than BotFather. The dialog allows another check without asking for the token again. The helper checks the bot, group setting, webhook and one fresh private match. It skips the fetched backlog. It refuses an existing setup.
5. After local confirmation, run `npm run restart`. Send `/status` and expect **Online**. Send `/help`, then try `/capture check the project tests`. Confirm the returned ID in Tasks on the Mac. Test once over cellular. Keep the Mac awake, online and running Jarvis.
6. For a spoken command, use the iPhone keyboard microphone, review the text and send. With no AI key, use `/brief`, `/tasks`, `/remember I prefer afternoons` or `/memory afternoons`. Local speech is optional. Open-ended model chat remains separate. Use `/chat` for a conversation-only request when configured. Use `/new` to clear recent conversation on this channel.

## Talk without slash commands

For on-device processing on the Mac, run `sh mac/setup-speech` from the checkout once, then `npm run restart`. This optional installer uses Python 3, Git, Xcode Command Line Tools, CMake in a local virtual environment, pinned whisper.cpp source and checksum-verified base.en weights (about 141 MiB). Requires macOS afconvert with Ogg/Opus decoding. Tested on Intel macOS 26.3. Check Connections or `npm run phone-status` for readiness. Presence of the files alone does not test the decoder.

Hold the Telegram microphone and say **Hey Jarvis, give me my daily summary**. Try **What’s on my plate?** for open manual tasks. Send one English voice note at a time, up to 30 seconds and 15 minutes per local day, subject to lower configured limits. Failed attempts count. The Mac must stay awake. Telegram carries the audio. No chat key is required.

For a save, review the transcript and send the desired words as text. The iPhone keyboard microphone also sends text. Try **Add a task to buy tea**, **Remember that I prefer tea**, **What did you just save?** and **What do you remember about tea?**. Use **Start over** to clear the recent reference. Stored items remain. Use explicit slash commands for administrative task changes. Plain requests to monitor or schedule do not create background jobs.

A summary uses cached data. Unavailable sources and samples at least an hour old cannot supply priority flags. Nothing is sent on a schedule. If speech fails, check the last local voice outcome and last reply with `npm run phone-status`. Try a short note in a quiet room. No automatic cloud fallback.

## Check a specific voice reply

In Connections, look at **Last voice note** separately from **Last reply**. The latest eligible voice note records time, processing result and Telegram delivery state. A later text message does not replace that receipt. **Read** means a recognized read request. **Review** means the transcript was returned for review. **Limit**, **empty**, **paused**, **offline** and **failed** explain why no read ran. **Accepted** means Telegram acknowledged the reply. An unknown outcome is never automatically retried. Missing evidence cannot distinguish an unsent message, a different chat or an ignored update. No audio, transcript or sender ID is stored in this receipt.

To correct a Telegram preference, ask **What do you remember about tea?** Then send **Correct memory 3 from I like tea to I prefer coffee** as text with the actual number and matching old words. The prior version expires and stays in local history. The new active record gets a new number. Recent model context clears. Ambiguous corrections change nothing. Use the Mac Memory editor for phrases containing ambiguous “ to ” separators, profile entries or other sources.

## Verify the full path

1. Keep the Mac awake and online. Turn off Wi-Fi on the iPhone briefly and confirm cellular data works. Send `/status` in the paired chat. Expect Online or Paused. Turn Wi-Fi back on after testing.
2. Tap the keyboard microphone and dictate **Jarvis, capture review the workspace test**. Review the text, then send. The response includes an ID. Send `/inbox` and look for the same ID. This creates a real local manual task, with no schedule. Close it with `/complete` followed by its number when done.
3. Open Connections on the Mac or run `npm run phone-status`. A successful poll means Telegram answered. An accepted reply means Telegram acknowledged it. Only the phone can confirm display. Unknown replies are never automatically repeated. Check the inbox before resubmitting.
4. Try `/project demo r1 p1` for a simulated proposal. See the latest preview in Overview or Connections. Repeat the same ID to verify replay rejection. The test name and file path are labels only.

A sleeping Mac cannot respond. Messages older than 15 minutes are skipped on receipt. If you see no response, wake the Mac, wait for a fresh poll and send a new /status. Voice notes require local speech files. Only a few read-only phrases dispatch directly from a voice note. Other transcripts are returned for review. Keyboard dictation sends ordinary text.

**Privacy** — The bot name may be discoverable. Only the paired private account receives replies. Anyone controlling that Telegram account could access Jarvis tasks and memory. Telegram carries your messages and replies. The Mac stores the token, account ID and starting offset in the login Keychain under JarvisLocal / TELEGRAM_PAIR. SQLite stores tasks, explicit memories, update IDs and operational state. GitHub gets reviewed code, examples, synthetic tests and docs only. Proactive sends are disabled by default. The bot cannot control desktop windows.

**Stop** — Use `npm run stop` locally for an immediate service stop. For revocation, revoke the token with BotFather, remove the TELEGRAM_PAIR item in Keychain Access and restart. A remote /pause still allows /status and /resume. If pairing expires, repeat the setup with a fresh challenge. Do not run two consumers.

See [Telegram’s tutorial](https://core.telegram.org/bots/tutorial) and [Bot API](https://core.telegram.org/bots/api#getupdates).

# Simulated callbacks · V0.4

Use **Tasks → Simulated callback** or enter these commands one at a time after creating appointment 6 and saving rules. Substitute your ID. Each line represents a scripted event. The browser creates a unique event ID on each click.

```text
/callback 6 first e1 start
/callback 6 first e2 busy
/callback 6 return e1 start
/callback 6 return e2 consent
/callback 6 return e3 offer 2030-06-03T10:00 America/Los_Angeles ? 80
/callback 6 return e4 interrupt
/callback 6 return e5 resume
/callback 6 return e6 end
```

The first attempt ends busy. The return call starts with AI disclosure and a fresh consent request. Only the owner dashboard drives this offline simulator. No background caller is running. The shared task supplies comparison rules. A simulated offer uses those rules, including excluded weekdays, in isolation. It cannot enter the owner’s ranking or send a draft. Accepted events appear in History. Repeat an accepted event ID in the same attempt to check replay suppression.

Decline, busy, voicemail, unverified identity and end close an attempt. Hold or interrupt requires resume. There is a 20-event cap per attempt. The simulator uses local text, no audio, no real identity verification, no external provider and no spend. Consent in a simulation grants no real-world permissions. The older /rehearse command remains a standalone script.

## Choosing the line

- [Google Voice policy](https://support.google.com/voice/answer/9230450?hl=en) prohibits automating its system to place calls or send messages. Keep it manual. Do not automate the app.
- [Verified outbound caller ID](https://help.twilio.com/articles/223180048-Adding-a-verified-outbound-caller-ID-with-Twilio) may show an eligible number you control after verification. The call uses the provider’s network. Callbacks still go to the existing line. Verification alone cannot route them into Jarvis.
- Prefer a dedicated programmable number for a future two-way pilot. Confirm cost, country and carrier support first. Keep the personal line unchanged. No purchase, number transfer or forwarding is authorized.

## Future pilot gates

1. Compare structured constraints against an offer. Unknowns require clarification. A slot is not a reservation.
2. Exercise a mock transport before connecting [OpenClaw Voice Call](https://docs.openclaw.ai/plugins/voice-call). Simulate busy, voicemail, consent declined, hold, interruption, callback, ambiguous identity and duplicate delivery. Use one conversation ID per attempt and one outcome ID across attempts.
3. Before a real call require separate permission, recipient allowlisting, verified provider webhook signatures, destination and time restrictions, applicable legal and consent review, automatic AI disclosure, no recording by default, a spend reservation, maximum duration and a human takeover path. Caller ID alone cannot authorize disclosure. Do not disclose personal notes, credentials, medical details or payment information.
4. Only after explicit authorization consider a dedicated test line. Ask permission to proceed and stop on refusal. Require owner approval before accepting a slot, fee or cancellation. Log consent, disposition and a minimal confirmation reference. Reconcile carrier and inference costs. Escalate uncertain results without redialing blindly. External writes remain disabled today.
