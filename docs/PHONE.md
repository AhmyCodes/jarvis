# Capture from an iPhone · V0.6

The optional [Telegram setup](SETUP.md) requires an owner ID, a private bot and a running, awake Mac with internet access. It is a cloud channel. Connecting it also enables the existing bot commands and may deliver pending notices. Review those first. There is no remote desktop listener.

In the owner’s private chat type **/capture** and a space, then dictate the rest with the phone keyboard. Check the final text before sending. Try **/capture review the workspace tests**. A saved task ID confirms local storage. Check **Tasks** on the Mac. The new task has no schedule. Repeating an active objective returns its ID. To act on a workspace, separately enter **Workspace split demo** in the Mac panel and review it there.

Only the explicit /capture text route avoids model dispatch for this request. Other bot commands retain their normal permissions. A Telegram voice note follows the existing paid cloud transcription path before routing. Phone keyboard dictation has its own privacy settings. Never send secrets. This flow has synthetic coverage only.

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
