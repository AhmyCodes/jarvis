# Local operator guide

Use Terminal in the project root on Intel macOS with Git and npm. The bootstrap installs Intel Node 26.15.1 and npm 11 under .runtime only, then installs the lockfile, builds and runs preflight. Leave your global Node untouched.

```sh
npm run setup
npm start
npm run login
npm run status
npm run doctor
npm run pause
npm run resume
npm run restart
npm run stop
```

Login opens http://localhost:3210 with a single-use fragment valid for 60 seconds. The session lasts 12 hours or until restart. Login again after restarting. Use localhost exactly. A phone cannot reach loopback. Terminal pause requires the service to be running. In an emergency stop the service if the control API is unavailable.

For development stop the background service, then use `npm run dev` for foreground Node watch and Ctrl-C to exit. Rebuild UI changes with `npm run build`. Run `npm test` and `npm run build` before restarting. `npm run auditclaw` installs the pinned isolated CLI if missing and runs its security audit. Never run a second bot consumer.

## Personal credentials

Use Keychain Access → login → New Password Item. Set the item name/service to **JarvisLocal**, the account to one variable name below and the password to its value. Keep secret fields blank in ~/.jarvis/config when using Keychain. For nonsecret IDs use `nano ~/.jarvis/config`. This file also supports secrets as a fallback, so keep mode 600 and directory mode 700. Config takes precedence over Keychain. No secrets belong in chats, shell arguments, Git, screenshots or project .env files. Restart after any change and run doctor. Configured means present, not verified.

1. **GitHub**. Set GH_USER to your personal username. Public reads work immediately. Optional GH_READ_TOKEN is a [fine-grained token](https://github.com/settings/personal-access-tokens/new) restricted to selected personal repositories with only Metadata, Contents, Issues and Pull requests read. Revoke in Developer settings and remove the entry. Run the repository task to refresh. Some private repositories may fall outside the sample.
2. **OpenAI**. Create a dedicated [project API key](https://platform.openai.com/api-keys) with only Responses and audio transcription access. Store as OPENAI_API_KEY. Check project access and billing separately. No billing changes are made. Test one short question, then check Activity. A failed request can reserve spend. Revoke the key at the same site.
3. **Telegram**. Create a dedicated bot via [BotFather](https://t.me/BotFather) using /newbot. Disable group joining via /setjoingroups. Store TELEGRAM_TOKEN. Set OWNER_ID to your verified numeric personal user ID, never a handle. If needed, use Telegram Desktop’s personal JSON export and inspect personal_information.user_id locally. Do not use an employer account. Use a new bot with no webhook. Restart, open the private chat, send /start then /brief. Try a short voice note only after enabling OpenAI. Voice is transcribed in the cloud and can trigger the same local commands as text. Disable with removal of the token and restart. Revoke through BotFather.
4. **Google**. In a personal [Cloud project](https://console.cloud.google.com/) enable Gmail API and Google Calendar API. Configure External consent, add your personal account as a test user and create a Desktop app OAuth client. Set GOOGLE_ID and store GOOGLE_SECRET. Run `npm run google`, open the printed authorization URL locally and verify the account and two requested read-only scopes. The one-time loopback listener checks state and PKCE and saves GOOGLE_REFRESH to login Keychain. Restart and run both tasks. External Testing refresh tokens for these scopes generally [expire in seven days](https://developers.google.com/identity/protocols/oauth2#expiration). On “expired” run google again and restart. [Revoke consent](https://myaccount.google.com/connections), delete JarvisLocal Google entries and remove local values to disconnect. Existing snapshots and backups are separate. The Gmail link assumes your personal account occupies browser slot 0.

## Operations

- Telegram and dashboard accept /start /help /status /brief /tasks /remember TEXT /memory QUERY /approvals /activity /cost /pause /resume /cancel ID. Add an ID to pause or resume an assignment. /complete ID closes it. Proposals never authorize writes.
- Tasks → Schedule accepts positive whole minutes or daily HH:MM. Scheduling reactivates a paused task. Pause individual checks to disable them. Settings controls IANA zone, quiet hours, daily and monthly dollar limits, voice bounds and model. Changing zone is locked after spending in the current month. Use integer seconds, hours and output tokens. Quiet hours suppress notifications. View results locally. No wake timers.
- `npm run backup` takes a consistent SQLite snapshot in ~/.jarvis. Stop before `npm run restore -- backup-123456789.db` using the actual basename. Only restore trusted local snapshots. The previous DB is copied first. Current ledger, settings, offset and seen IDs take precedence where available. Restore starts paused. Verify provider spending and credentials before resume, especially after disk loss. Backups omit Keychain and config. Encrypt any external copy.
- Optional login startup uses a per-user LaunchAgent. Copy docs/launch.plist.example to ~/Library/LaunchAgents/local.jarvis.plist only if unused. Replace both PROJECT_ROOT values with the absolute checkout path. Run `plutil -lint ~/Library/LaunchAgents/local.jarvis.plist` then `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/local.jarvis.plist` with the manual server stopped. No KeepAlive, sudo or power tweaks. macOS privacy settings may restrict Documents. Prefer manual start if blocked.
- Uninstall by booting out any optional agent with `launchctl bootout gui/$(id -u)/local.jarvis`, removing that plist, stopping Jarvis and removing only the checkout. Keep ~/.jarvis and Keychain entries for recovery. Revoke tokens independently. No global package was installed.
