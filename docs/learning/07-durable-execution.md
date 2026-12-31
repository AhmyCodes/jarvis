# A timer is a hint

Persist due times in SQLite so a sleeping Mac can recover. src/core.ts collapses overdue intervals into one run, retries transient failures twice and advances from recovery time. An interrupted read may repeat. Notifications can still duplicate if the process crashes before recording a successful send.

Exercise: use a temporary database and set due to 1. Call tick twice. Why does one process suffice today? What does a [SQLite transaction](https://www.sqlite.org/lang_transaction.html) fail to protect across a network send?

## One-shot review

In src/outcomes.ts the review checks the expected due time and status in the update itself. The new event and cleared deadline commit together. Run the overdue recovery test twice. Why can state be correct while a Telegram notification is lost? Design a transactional outbox before introducing callbacks.
