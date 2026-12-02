# Core Module 11 — Admin Monitoring and Events

## 1. Purpose
Give admins read access to queue, workers, performance and event history, and let them change scaling settings. Powers frontend screens S13 (models, via module 07) and S14 (workers and scaling).

## 2. Responsibilities / Non-goals
**Does:** aggregate queue/worker/performance data, store and serve events, expose scaling configuration, health endpoint, public config for the UI.
**Does not:** make scaling decisions (module 10) or run model deployments (module 07).

## 3. Interfaces
`GET /admin/workers` · `PUT /admin/scaling` · `GET /admin/events` · `GET /health` · `GET /config` (API reference §10, §12). All `/admin/*` routes use `requireAuth` + `requireRole('admin')`.

## 4. `GET /admin/workers` assembly
1. Queue numbers from the RabbitMQ management API (cache 2 s): `waiting = messages_ready`, `inFlight = messages_unacknowledged`.
2. `retrying` = count of jobs with `status:'retrying'`; `deadLettered` = message count of `jobs.dead`.
3. `workers` from the `workers` collection where `lastSeenAt` is within 15 s; recently lost workers appear as `lost` for one minute.
4. `scaling` from `scaling_config` plus the controller state document (`current`, `lastAction`, `lastActionAt`, `hardCap`).
5. `metrics` for the last 5 minutes from completed jobs: end-to-end latency `totalMs = completedAt − createdAt` (median and p95), processing time `processingMs` (median, p95), `throughputPerMin`.
```js
Job.aggregate([{ $match: { status:'completed', completedAt: { $gte: since } } },
               { $group: { _id: null, n: { $sum: 1 }, totals: { $push: '$totalMs' }, proc: { $push: '$processingMs' } } }])
```
Compute percentiles in code (or `$percentile` on MongoDB 7). Return `p50Ms`/`p95Ms` as end-to-end and add `processingP50Ms`/`processingP95Ms` as extra fields.

## 5. Events (`events` collection)
```
{ _id, type, at, level:"info"|"warn"|"error", actor:"system"|userId, workerId?, jobId?, version?, details:{} }
```
Types: `scale_up, scale_down, scale_blocked_memory, scale_failed, worker_failed, job_retried, job_failed, job_discarded, publish_failed, sweeper_recovered, deploy_started, deploy_done, deploy_failed, model_retrain, scaling_updated, feedback_reviewed, review_view, batch_retry, login_lockout`.
TTL index keeps 30 days (configurable). `GET /admin/events?limit=50&type=` returns newest first; `limit ≤ 200`. **Never store email text or tokens in events.**

## 6. `PUT /admin/scaling`
Zod validation: `min ≥ 1`, `max ≥ min`, `max ≤ WORKER_HARD_CAP` (values above the cap are rejected with `VALIDATION_ERROR`, not silently clamped, so the UI can explain), `scaleUpQueueThreshold ≥ 1`, `cooldownSeconds ≥ 10`. Save to `scaling_config`, write a `scaling_updated` event, return the stored values. The controller reloads within 10 s.

## 7. `GET /health`
Public and minimal: `{api:"ok", db:"ok"|"down", queue:"ok"|"down"}` (HTTP 200 even when a dependency is down, so the frontend can show its banner; Docker healthchecks use the `api` field and dependency fields). DB check: `ping`; queue: channel open and management API reachable. `GET /health/details` (admin only): uptime, versions, active model.

## 8. `GET /config`
Public limits for the UI: `{maxEmlMB, maxCsvMB, maxCsvRows, maxBodyChars, supportedLanguages:["en","bn","hi"], classifiers:[...], workerHardCap}`. `classifiers` come from the active model's metadata (module 07).

## 9. Performance and safety
Cache heavy aggregates for 5 s; index `jobs(status, completedAt)` and `events(at)`; admin responses contain no user emails or email text; modest rate limit; log admin actions.

## 10. Tests
| Test | Expected |
|---|---|
| Normal user calls `/admin/workers` | 403 |
| Heartbeat older than 15 s | worker not listed as live |
| `max` above the hard cap | 400 `VALIDATION_ERROR` |
| `min > max` | 400 |
| Events pagination and type filter | correct |
| `/health` with MongoDB stopped | `db:"down"` |
| p95 on a known data set | equals manual calculation |

## 11. Done checklist
- [ ] Queue, worker and performance aggregation
- [ ] Event model, TTL and filtered endpoint
- [ ] Scaling config validated and persisted
- [ ] Health and config endpoints
