# Core Module 05 — Queue and Reliability (RabbitMQ)

## 1. Purpose
Share checking work across workers and guarantee no silent job loss, bounded retries and duplicate-safe results.

## 2. Responsibilities / Non-goals
**Does:** broker topology, confirmed publishing, claim/lease protocol, delayed retry, expired-job recovery, dead-letter handling, queue health.
**Does not:** prediction logic (modules 06/07) or starting/stopping workers (module 10).

## 3. Topology

| Name | Type | Purpose |
|---|---|---|
| `jobs.exchange` | direct, durable | entry point |
| `jobs.check` | durable queue, key `check` | main work queue |
| `jobs.retry` | durable queue, `x-message-ttl: 30000`, dead-letters to `jobs.exchange` key `check` | delayed retry |
| `jobs.dead` | durable queue | exhausted jobs (audit; DB also says `failed`) |
| `model.control` | fanout exchange | version-switch messages to all workers |
| `worker.<id>.control` | exclusive per-worker queue | stop-when-idle commands from the controller |
| `training.queue` | durable queue | retrain requests for the ML team's trainer (module 07) |

Message body (JSON, persistent): `{"jobId":"...","v":1}`. Only the ID travels; the worker reads text from MongoDB (small messages, single source of truth). Topology is declared idempotently at API and worker startup.

## 4. Publishing (API, `queue/publisher.js`)
- One long-lived `amqplib` connection with a **confirm channel**.
- `publish(..., {persistent:true, contentType:'application/json', messageId: jobId})` then `await channel.waitForConfirms()`.
- Reconnect with backoff on `close`; while disconnected, publishing throws → API returns `503 QUEUE_UNAVAILABLE`.
- `publishState: pending → published` on each job is the "publication tracking" the proposal requires.

## 5. Claim and complete protocol (worker, MongoDB)
**Claim** — atomic:
```
findOneAndUpdate(
  { _id: jobId, status: { $in: ['queued','retrying'] }, attempts: { $lt: maxAttempts } },
  { $set: { status:'processing', startedAt: now, leaseExpiresAt: now+120s, claimToken: uuid, workerId },
    $inc: { attempts: 1 } },
  { returnDocument: 'after' })
```
If it returns nothing, the job is already finished or owned by someone else → **ack and skip** (duplicate-safe).
Extend `leaseExpiresAt` during long work.

**Complete** — guarded:
```
updateOne({ _id: jobId, claimToken, status:'processing' },
          { $set: { status:'completed', result, language, completedAt, processingMs, totalMs, modelVersion } })
```
Ack only when `matchedCount == 1`; otherwise the job was reclaimed, so ack and drop.

**Order: save result → then ack.** If the worker dies before the ack, RabbitMQ redelivers; the claim filter blocks reprocessing a finished job.

## 6. Failure and retry rules
| Situation | Action |
|---|---|
| Transient error, attempts < 3 | set `retrying`, publish to `jobs.retry` (30 s TTL), ack original |
| Attempts = 3 | set `failed` with `error:{code:"PROCESSING_FAILED", message:"…user-safe…"}`, publish to `jobs.dead`, ack |
| Invalid JSON / unknown job | ack and record `job_discarded` event |
| Worker crash (`kill -9`) | unacked message redelivered, or lease expiry recovered by the sweeper |
| Broker restart | durable queues and persistent messages survive; publisher/consumer reconnect |

## 7. Sweeper (API background task, `queue/sweeper.js`)
Every 30 s; only one instance runs it (a `locks` document with an expiry, acquired by `findOneAndUpdate`):
1. **Unpublished jobs:** `publishState:'pending' AND createdAt < now-30s` → publish, set `published`.
2. **Expired leases:** `status:'processing' AND leaseExpiresAt < now` → if `attempts < max` set `retrying` and publish to `jobs.retry` (`job_retried` event); else `failed` (`job_failed` event).
3. **Stuck queued:** `queued` for over 10 minutes with no consumers on the queue → warning event (do not mass-republish).

## 8. Backpressure and limits
- Per-user cap on pending jobs and simultaneous batches.
- Optional `x-max-length` with `overflow: reject-publish` so publishing fails loudly instead of growing without bound.
- `/health` verifies the broker connection; `/admin/workers` reads queue depth from the RabbitMQ management API (`GET /api/queues/%2F/jobs.check`).

## 9. Ordering and duplicates
Order is not guaranteed and not required. Delivery is at-least-once; the idempotent claim plus guarded complete give exactly-once **visible** results.

## 10. Tests (failure injection)
| Scenario | Expected |
|---|---|
| Kill worker mid-job | redelivered, completes once, `attempts` = 2 |
| Stop broker 20 s during submissions | 503 or sweeper republish; nothing lost |
| Restart API between insert and publish | sweeper publishes the pending job |
| Same message delivered twice | second acked and skipped |
| Worker raises on every job | 3 attempts, then `failed`, one `jobs.dead` entry |
| Frozen worker (lease expires) | sweeper retries; stale write rejected by `claimToken` |
| 1,000 jobs, 3 workers | exactly 1,000 results, no duplicates |

## 11. Done checklist
- [ ] Topology created idempotently
- [ ] Confirmed publishing with reconnect
- [ ] Claim/complete protocol in worker, recovery in sweeper
- [ ] Sweeper lock and events
- [ ] Failure-injection tests automated
