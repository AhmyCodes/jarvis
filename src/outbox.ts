import { clock, Store } from "./store.ts";

// Only explicit rejection proves the transport did not accept a message.
export class NotDelivered extends Error {}

export async function deliverReviews(
  s: Store,
  notify: ((text: string) => Promise<void>) | undefined,
  signal: AbortSignal,
) {
  const now = Date.now();
  // One scheduler owns this database. A prior in-flight attempt lost its receipt.
  s.run("update outbox set state='unknown' where state='sending'");
  s.run("delete from outbox where created<?", now - 30 * 86400000);
  s.run(`update outbox set state='superseded' where state='pending' and
 (exists(select 1 from tasks where tasks.id=outbox.task and status in ('completed','cancelled'))
 or exists(select 1 from outcome_events e where e.task=outbox.task and e.id>outbox.event and e.kind in ('wait','offer','slot','review due')))`);
  if (!notify) return;
  for (const row of s.rows(
    "select o.* from outbox o join tasks t on t.id=o.task where o.state='pending' and o.retry<=? and t.status='blocked' and t.blocker='Awaiting owner review' order by event limit 10",
    now,
  )) {
    const { zone, quiet, wake } = s.cfg,
      h = clock(zone).hour;
    if (
      signal.aborted ||
      s.paused ||
      (quiet > wake ? h >= quiet || h < wake : h >= quiet && h < wake)
    )
      return;
    const task = s.rows(
      "select objective from tasks where id=? and status='blocked' and blocker='Awaiting owner review'",
      row.task,
    )[0];
    if (!task) continue;
    if (
      !s.run(
        "update outbox set state='sending',attempts=attempts+1 where event=? and state='pending'",
        row.event,
      ).changes
    )
      continue;
    let state = "sent";
    try {
      await notify(
        "Follow-up due · #" +
          row.task +
          " " +
          task.objective +
          "\nCheck for a reply or record the next step.",
      );
    } catch (e) {
      state =
        e instanceof NotDelivered
          ? row.attempts < 2
            ? "pending"
            : "failed"
          : "unknown";
    }
    s.run(
      "update outbox set state=?,retry=? where event=?",
      state,
      Date.now() + 60000 * 2 ** row.attempts,
      row.event,
    );
  }
}
