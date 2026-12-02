# SplitStream Mail — API Reference (v1)

Backend: Node.js + Express. Database: MongoDB. Queue: RabbitMQ. Workers: Python (Pika). This document defines the contract the React frontend consumes.

**Base URL:** `/api/v1` · **Format:** JSON (`application/json`) except uploads (`multipart/form-data`) · **Auth:** session cookie (`HttpOnly`) + CSRF header on mutating calls.

---

## 1. Conventions

### 1.1 Roles
`user` (default), `reviewer`, `admin`. Users can access **only their own** records; cross-user access returns `404` (preferred, avoids leaking existence) or `403`.

### 1.2 Headers
| Header | When |
|---|---|
| `Cookie: sid=...` | all authenticated calls |
| `X-CSRF-Token` | POST / PUT / PATCH / DELETE |
| `Idempotency-Key` | optional on job/batch creation to prevent duplicate submissions |

### 1.3 Standard success envelope
```json
{ "data": { }, "meta": { } }
```

### 1.4 Standard error envelope
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Body text is required.", "details": [{ "field": "body", "issue": "required" }] } }
```

### 1.5 Pagination
`?page=1&pageSize=20` → `meta: { page, pageSize, total, totalPages }`. Cursor variant for Gmail: `?cursor=...` → `meta: { nextCursor }`.

### 1.6 Job states
`queued → processing → completed` · `processing → retrying → processing` (max 3 attempts) · any → `failed` after attempts exhausted.

Job object fields: `id, source, status, attempts, maxAttempts (3), createdAt, startedAt, completedAt, result?, error?`.

---

## 2. Data Models

### 2.1 Job
```json
{
  "id": "665f1c...",
  "source": "text | eml | csv | gmail",
  "batchId": null,
  "status": "completed",
  "attempts": 1,
  "maxAttempts": 3,
  "subject": "You won a prize!",
  "preview": "Click here to claim...",
  "language": "en | bn | hi | mixed | unknown",
  "classifier": "logistic_regression | naive_bayes",
  "modelVersion": "v3",
  "createdAt": "2026-11-12T10:00:00Z",
  "completedAt": "2026-11-12T10:00:01Z",
  "processingMs": 412,
  "result": {
    "label": "spam | not_spam",
    "probability": 0.93,
    "explanation": {
      "method": "lr_coefficient | nb_loglikelihood",
      "features": [ { "term": "prize", "contribution": 1.82 }, { "term": "meeting", "contribution": -0.74 } ]
    },
    "links": [
      { "url": "http://192.168.0.5/login", "indicators": ["ip_host"], "severity": "high | medium | low | none" }
    ],
    "linkSummary": "warning | none_found | no_links"
  },
  "feedback": { "submitted": true, "correctLabel": "not_spam", "status": "pending | approved | rejected" },
  "error": null
}
```
Positive `contribution` pushes toward Spam; negative toward Not Spam.

### 2.2 Batch
```json
{ "id": "...", "source": "csv", "fileName": "emails.csv", "status": "processing | completed | completed_with_errors | failed",
  "total": 500, "completed": 320, "failed": 2, "queued": 178, "createdAt": "...", "summary": { "spam": 90, "not_spam": 228 } }
```

### 2.3 User
```json
{ "id": "...", "name": "Asha", "email": "asha@example.com", "role": "user", "gmail": { "connected": true, "address": "asha@gmail.com", "scope": "read-only" } }
```

---

## 3. Error Codes

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Bad/missing fields |
| 400 | `UNSUPPORTED_FILE` | Wrong extension/MIME |
| 400 | `CSV_INVALID` | Missing columns, bad encoding, row errors (`details` lists rows) |
| 401 | `UNAUTHENTICATED` | No/expired session |
| 401 | `INVALID_CREDENTIALS` | Wrong email/password |
| 403 | `FORBIDDEN` | Role not allowed |
| 403 | `CSRF_INVALID` | Missing/invalid CSRF token |
| 404 | `NOT_FOUND` | Missing or not owned |
| 409 | `EMAIL_TAKEN` | Registration conflict |
| 409 | `FEEDBACK_EXISTS` | Already reported for this job |
| 409 | `GMAIL_NOT_CONNECTED` | Gmail call without connection |
| 413 | `FILE_TOO_LARGE` | Exceeds limit |
| 422 | `FEEDBACK_NOT_ALLOWED` | Job not completed |
| 423 | `GMAIL_REVOKED` | Google access revoked; reconnect needed |
| 429 | `RATE_LIMITED` | Too many requests / Gmail API limit (`Retry-After` header) |
| 500 | `INTERNAL_ERROR` | Unexpected |
| 503 | `QUEUE_UNAVAILABLE` | Broker down; job not accepted |

---

## 4. Auth

### POST `/auth/register`
Body: `{ "name", "email", "password" }` → `201` `{ data: User }` (session started).
Errors: `VALIDATION_ERROR`, `EMAIL_TAKEN`.

### POST `/auth/login`
Body: `{ "email", "password" }` → `200` `{ data: User }`. Errors: `INVALID_CREDENTIALS`, `RATE_LIMITED` (lockout after repeated failures).

### POST `/auth/logout` → `204`.

### GET `/auth/me` → `200` `{ data: User }` · `401` if no session.

### GET `/auth/csrf` → `200` `{ data: { token } }`.

---

## 5. Single-Email Checks

### POST `/jobs`  — text entry
Body:
```json
{ "subject": "optional", "body": "required text", "classifier": "logistic_regression" }
```
`classifier` optional (server default = the validated best model). Response `202`:
```json
{ "data": { "id": "665f...", "status": "queued" } }
```
Errors: `VALIDATION_ERROR`, `QUEUE_UNAVAILABLE`.

### POST `/jobs/eml` — .eml upload
`multipart/form-data`: field `file` (`.eml`, ≤ 5 MB). Server parses headers/body (HTML treated as content, not executed). Response `202` `{ data: { id, status: "queued" } }`.
Errors: `UNSUPPORTED_FILE`, `FILE_TOO_LARGE`.

### GET `/jobs/:id`
Returns `Job`. While not finished, `result` is `null`. Frontend polls this endpoint.

### GET `/jobs`
Query: `page, pageSize, status, source, label, language, q (subject/preview search), from, to (ISO dates), sort (createdAt:desc default)`.
Returns `{ data: Job[] (without full explanation), meta }`.

### DELETE `/jobs/:id`
Deletes the user's **own check record** from the app (not any email). `204`. Part of retention/deletion controls.

---

## 6. Bulk CSV

### POST `/batches`
`multipart/form-data`: field `file` (`.csv`, UTF-8, columns `subject`, `body`, optional `id`). Response `202`:
```json
{ "data": { "id": "batch123", "total": 500, "status": "processing" } }
```
Errors: `CSV_INVALID` (with row details), `FILE_TOO_LARGE`, `UNSUPPORTED_FILE`.

### GET `/batches/:id` → `Batch`.

### GET `/batches/:id/jobs`
Query: `page, pageSize, status, label`. Returns `{ data: Job[], meta }`.

### GET `/batches/:id/export`
`text/csv` download: `row_id, subject, label, probability, language, link_summary, status`. (Contains the user's own data only.)

### GET `/batches/template` → sample CSV file.

---

## 7. Gmail (read-only, OAuth)

### GET `/gmail/connect`
Returns `{ data: { authUrl } }`; frontend redirects the browser to Google consent. Only the **read-only** scope is requested.

### GET `/gmail/callback` (browser redirect, handled by backend)
Stores encrypted tokens server-side, redirects to `/check/gmail?connected=1` (or `?error=access_denied`).

### GET `/gmail/status` → `{ data: { connected, address, connectedAt, scope: "read-only" } }`.

### GET `/gmail/messages`
Query: `cursor, pageSize (≤ 25), q (Gmail search text)`. Returns `{ data: [ { messageId, from, subject, snippet, date } ], meta: { nextCursor } }`.
Errors: `GMAIL_NOT_CONNECTED`, `GMAIL_REVOKED`, `RATE_LIMITED`.

### POST `/gmail/check`
Body: `{ "messageIds": ["id1","id2"] }` (max 25). Response `202`: `{ data: { batchId } }` (creates a batch with `source:"gmail"`). The app never deletes/sends/modifies emails.

### DELETE `/gmail/connection`
Revokes tokens and disconnects. `204`.

---

## 8. Feedback and Review

### POST `/jobs/:id/feedback`
Body: `{ "correctLabel": "spam | not_spam", "comment": "optional ≤ 500 chars" }` → `201` `{ data: { id, status: "pending" } }`.
Errors: `FEEDBACK_EXISTS`, `FEEDBACK_NOT_ALLOWED`.

### GET `/review/queue`  (reviewer, admin)
Query: `page, pageSize, status (pending default), language`. Returns:
```json
{ "data": [ { "id": "fb1", "jobId": "...", "language": "bn", "predictedLabel": "spam", "suggestedLabel": "not_spam",
  "probability": 0.81, "textPreview": "…", "comment": "…", "createdAt": "…" } ], "meta": {…} }
```
Reviewers see text needed for review only (minimised); access is audit-logged.

### POST `/review/:feedbackId/decision`  (reviewer, admin)
Body: `{ "decision": "approve | reject", "finalLabel": "spam | not_spam", "note": "optional" }` → `200`.

### GET `/review/stats` → `{ pending, approved, rejected, approvedByLanguage: { en, bn, hi } }`.

---

## 9. Model Management (admin)

### GET `/admin/models`
```json
{ "data": [ { "version": "v3", "classifier": "logistic_regression", "status": "active | candidate | retired | rejected",
  "trainedAt": "…", "trainingSamples": { "en": 0, "bn": 0, "hi": 0 },
  "metrics": { "en": { "precision":0,"recall":0,"f1":0,"accuracy":0,"fpr":0,"n":0 }, "bn": {…}, "hi": {…} },
  "fixedTestSetId": "test-v1" } ] }
```
(Values are reported measurements with sample sizes — never presented as guaranteed.)

### POST `/admin/models/retrain`
Body: `{ "useApprovedFeedback": true }` → `202` `{ data: { candidateVersion } }`. Trains a **candidate** only.

### POST `/admin/models/:version/deploy`
Allowed only if the candidate passed evaluation on the fixed test set. Triggers drain-then-switch so all workers use one version. `202`. Error: `422 EVALUATION_NOT_PASSED`.

### POST `/admin/models/:version/rollback` → `202` (restores the retained prior version).

### GET `/admin/models/compare?a=v2&b=v3` → metrics side by side.

---

## 10. Workers and Scaling (admin)

### GET `/admin/workers`
```json
{ "data": {
  "queue": { "waiting": 42, "inFlight": 6, "retrying": 1, "deadLettered": 0 },
  "workers": [ { "id": "w1", "host": "laptop-1", "status": "busy | idle | stopping", "modelVersion": "v3",
    "currentJobs": 1, "cpuPct": 55, "ramMB": 410, "startedAt": "…" } ],
  "scaling": { "min": 1, "max": 4, "current": 2, "scaleUpQueueThreshold": 20, "cooldownSeconds": 60, "lastAction": "scale_up", "lastActionAt": "…" },
  "metrics": { "throughputPerMin": 120, "p50Ms": 380, "p95Ms": 910 }
} }
```

### PUT `/admin/scaling`
Body: `{ "min": 1, "max": 4, "scaleUpQueueThreshold": 20, "cooldownSeconds": 60 }`. Validated against the configured hard cap. `200`.

### GET `/admin/events?limit=50` → scaling/worker/retry event log (`scale_up`, `scale_down`, `worker_failed`, `job_retried`, `job_failed`).

---

## 11. Account and Privacy

### GET `/account/export` → JSON/ZIP of the user's own data.
### DELETE `/account/data` → deletes the user's jobs/batches/feedback; `204`.
### DELETE `/account` → deletes the account and all data; requires body `{ "password" }`; `204`.
### PUT `/account/password` → `{ currentPassword, newPassword }`.

---

## 12. Misc

### GET `/config`
Public limits for UI validation: `{ maxEmlMB, maxCsvMB, maxCsvRows, maxBodyChars, supportedLanguages:["en","bn","hi"], classifiers:[…] }`.

### GET `/health` → `{ api:"ok", db:"ok", queue:"ok" }` (used for status banner).

---

## 13. Behavioural Guarantees the Frontend Can Rely On

- Job creation returns only after the job is **persisted and published** to the queue; otherwise `503`.
- A job is `completed` only after the result is saved; retries never produce two visible results (duplicate-safe writes).
- A job fails permanently after **3 attempts**; `error.message` is user-safe.
- Results are tagged with the `modelVersion` that produced them.
- Rate limits and Gmail quota errors return `429` with `Retry-After`.
