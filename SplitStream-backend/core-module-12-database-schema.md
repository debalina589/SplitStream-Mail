# Core Module 12 — Database Schema (MongoDB)

## 1. Purpose
One reference for every collection, field, index and retention rule. API, worker and controller (and the ML trainer, for the registry) must agree on these shapes.

## 2. Collections overview
| Collection | Written by | Read by |
|---|---|---|
| `users` | API | API |
| `sessions` | API (connect-mongo) | API |
| `jobs` | API (create), worker (claim/complete), sweeper | API, worker |
| `batches` | API | API |
| `gmail_connections` | API | API |
| `feedback` | API | API, ML trainer (approved export) |
| `models` (registry) | API, ML trainer | API, workers |
| `system` | API (deploy) | API, workers, controller |
| `workers` | workers (heartbeat) | API, controller |
| `scaling_config` | API (admin), controller (state) | controller, API |
| `events` | all services | API |
| `locks` | API (sweeper) | API |

## 3. `users`
```
{ _id, name, email (lowercase, unique), passwordHash, role:"user"|"reviewer"|"admin",
  consentAcceptedAt, createdAt, lastLoginAt, failedLogins:0, lockedUntil:null, disabled:false }
```
Index: `{email:1}` unique.

## 4. `jobs`
```
{ _id, userId, source:"text"|"eml"|"csv"|"gmail", batchId?, rowIndex?, gmailMessageId?,
  subject, body, preview, links:[String], anchorTexts:[{href,text}], attachments:[{filename,contentType,size}],
  language:"en"|"bn"|"hi"|"mixed"|"unknown", textHash, classifier,
  status:"queued"|"processing"|"retrying"|"completed"|"failed",
  attempts:0, maxAttempts:3, claimToken?, workerId?, leaseExpiresAt?,
  publishState:"pending"|"published", publishedAt?, idempotencyKey?,
  createdAt, startedAt?, completedAt?, processingMs?, totalMs?, modelVersion?,
  result?:{ label:"spam"|"not_spam", probability, lowInformation?,
            explanation:{ method, features:[{term, contribution, kind?}] },
            links:[{url, indicators:[String], severity}], linkSummary:"warning"|"none_found"|"no_links" },
  error?:{ code, message },
  feedback?:{ id, status } }
```
Indexes:
| Index | Use |
|---|---|
| `{userId:1, createdAt:-1}` | history |
| `{userId:1, status:1, createdAt:-1}` | filters, in-progress list |
| `{batchId:1, status:1}` | batch aggregation |
| `{batchId:1, rowIndex:1}` | batch listing and export |
| `{status:1, leaseExpiresAt:1}` | sweeper recovery |
| `{publishState:1, createdAt:1}` | unpublished sweep |
| `{status:1, completedAt:-1}` | admin metrics |
| `{userId:1, idempotencyKey:1}` unique, sparse | idempotency |
Retention: user-controlled deletion; optional `JOB_RETENTION_DAYS` (module 13).

## 5. `batches`
`{ _id, userId, source:"csv"|"gmail", fileName?, total, createdAt, completedAt? }` — counters derived by aggregation. Index `{userId:1, createdAt:-1}`.

## 6. `gmail_connections`
`{ _id, userId (unique), googleEmail, scope:"gmail.readonly", accessTokenEnc, refreshTokenEnc, expiresAt, status:"active"|"revoked", connectedAt, lastUsedAt }`.

## 7. `feedback`
Shape in module 09. Indexes: `{jobId:1}` unique, `{status:1, createdAt:1}`, `{userId:1, createdAt:-1}`, `{textHash:1}`.

## 8. `models` (registry) and `system`
`models`: shape in module 07 §6; indexes `{version:1}` unique, `{status:1}`. Fields written by the ML trainer: `metrics`, `evaluation`, `files`, `artifactPath`, `status` (candidate/rejected).
`system`: `{ _id:"system", activeModel, previousModel, deploy:{state, target, startedAt}, trainingRunning }`.

## 9. `workers`
```
{ _id: workerId, host, pid, managed:Boolean, status:"idle"|"busy"|"stopping"|"lost",
  modelVersion, readyFor?, currentJobs, cpuPct, ramMB, startedAt, lastSeenAt }
```
Index `{lastSeenAt:1}` with TTL 120 s (dead workers disappear automatically).

## 10. `scaling_config`
`{ _id:"scaling", min, max, scaleUpQueueThreshold, cooldownSeconds, updatedBy, updatedAt }` and controller state `{ _id:"controller", cooldownUntil, lastAction, lastActionAt, current }`.

## 11. `events`
Shape in module 11. Indexes `{at:-1}`, `{type:1, at:-1}`, TTL `{at:1}` `expireAfterSeconds: 2592000`.

## 12. `locks`
`{ _id:"sweeper", owner, expiresAt }` with a TTL on `expiresAt`. Acquire with `findOneAndUpdate` + upsert guarded by expiry.

## 13. Mongoose conventions
- Strict schemas; explicit timestamp fields.
- `select:false` on `passwordHash`, `accessTokenEnc`, `refreshTokenEnc`.
- `lean()` for list queries; enum validation on `status`, `source`, `language`.
- `db/indexes.js` creates indexes at startup (idempotent).
- The Python worker (pymongo) uses identical field names. Add a **schema contract test** that inserts a job with the API models and reads it with the worker code (and the reverse) to catch drift.

## 14. Transactions
Single-document guarded updates (claim, complete, decision, deploy lock) give the atomicity needed. Multi-document "create batch + jobs" uses the compensating-action approach from module 03, so a replica set is not required.

## 15. Backup and local data
Docker volume for MongoDB; `scripts/backup.sh` (`mongodump`) before demos; seed script creates the three roles, the stub model registry entry and sample jobs for the frontend team.

## 16. Done checklist
- [ ] Mongoose models and indexes created at startup
- [ ] Worker uses identical field names (contract test)
- [ ] TTL indexes for sessions, workers, events, locks
- [ ] Seed and backup scripts
