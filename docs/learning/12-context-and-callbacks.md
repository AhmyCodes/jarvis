# Comparing a promise with an offer

In src/appointments.ts, a time without a zone is ambiguous. Converting to the owner's zone before comparing avoids accepting 6 PM Eastern when the rule is strictly after 3 PM Pacific. [Temporal](https://tc39.es/proposal-temporal/docs/zoneddatetime.html) also lets us reject a duplicated local hour. A conflict and a missing fact can coexist.

An outcome identifies the responsibility. An attempt identifies one simulated conversation. An event ID identifies one delivery. Persist those separately to avoid carrying consent from a prior call into a callback. src/outcomes.ts commits accepted events and state together. The tradeoff is that replay records need a retention plan.

Try replaying a consent event after restart. Why does a callback need fresh consent? What changes if two workers process an event concurrently? How would you stop a stale slot from overwriting a newer one?
