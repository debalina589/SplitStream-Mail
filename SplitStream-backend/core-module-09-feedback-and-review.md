# Core Module 09 — Feedback and Review

## 1. Purpose
Let users report wrong results, let authorised reviewers accept or reject those corrections, and make a clean set of **approved** labels available to the ML team. Unreviewed corrections never reach training.

## 2. Responsibilities / Non-goals
**Does:** feedback submission, review queue, decisions, stats, abuse controls, approved-data export.
**Does not:** train models (ML team) or alter the user's original result.

## 3. Interfaces
`POST /jobs/:id/feedback` · `GET /review/queue` · `GET /review/stats` · `POST /review/:feedbackId/decision` (API reference §8). Internal: `GET /internal/feedback/approved` (ML trainer only, service token).

## 4. Data (`feedback`)
```
{ _id, jobId, userId, predictedLabel, suggestedLabel, comment, language, textHash,
  textSnapshot, status:"pending"|"approved"|"rejected", finalLabel?, reviewerId?, reviewNote?,
  reviewedAt?, usedInModelVersions:[], createdAt }
```
Unique index on `jobId` (one report per job).

## 5. Implementation notes

### 5.1 Submit
Conditions: job exists and belongs to the user; `status = completed` (else `422 FEEDBACK_NOT_ALLOWED`); no existing feedback (`409 FEEDBACK_EXISTS`); `correctLabel` in `{spam, not_spam}` and **different** from the predicted label (a same-label report is not a correction → `VALIDATION_ERROR`); comment ≤ 500 chars. Save `predictedLabel`, `language`, `textHash` and a text snapshot (needed even if the user later deletes the job). Set the job's `feedback` summary field.

### 5.2 Abuse and regression controls
- ≤ 20 reports per user per day (`429`).
- Track each user's approval ratio; flag very low ratios to reviewers.
- Show conflicting labels for the same `textHash` together in the review queue.
- Event on bursts (many reports within a minute).

### 5.3 Review queue
`reviewer` or `admin` only. Filters: `status` (default `pending`), `language`, `predictedLabel`. Return only what is needed to review: plain text, prediction and probability, suggestion, comment, top explanation terms, link summary. **No user identity** in the payload. Every queue access writes a `review_view` event (audit).

### 5.4 Decision
Body `{decision: "approve"|"reject", finalLabel, note}`.
- A reviewer cannot decide on feedback they submitted themselves (`403`).
- Atomic `pending → approved|rejected`; already decided → `409` (the frontend shows "Already reviewed").
- `finalLabel` required on approve (the reviewer may overrule the user's suggestion; both are stored).
- Optional hardening: require two reviewers when the correction contradicts a high-confidence prediction (config flag).
- Record `reviewerId`, `reviewedAt`; write a `feedback_reviewed` event.

### 5.5 Stats
`pending`, `approved`, `rejected`, `approvedByLanguage {en,bn,hi}` for the review screen header and its imbalance hint.

## 6. Export for the ML team
`GET /internal/feedback/approved?since=<ISO>&unusedOnly=true` → JSON lines `{feedbackId, text, label (finalLabel), language, textHash, subject}`.
- Protected by a service token (env `INTERNAL_TOKEN`) and reachable only on the internal network; not exposed through the public proxy.
- Only `approved` rows; never pending or rejected.
- Contract note for the ML side: **the fixed test set must be excluded** by `textHash` (and near-duplicates) in their pipeline; the backend can also expose a `POST /internal/feedback/exclude` list but the responsibility sits with the trainer.
- After a candidate is registered, the trainer (or the registry update handler) records the candidate version in `usedInModelVersions`; a rejected candidate removes the mark so the items can be reused.

## 7. Errors
`FEEDBACK_EXISTS`, `FEEDBACK_NOT_ALLOWED`, `NOT_FOUND`, `FORBIDDEN`, `VALIDATION_ERROR`, `409` already decided, `RATE_LIMITED`.

## 8. Security and privacy
Role checks on every review route; minimal data; audit log; no bulk text download for reviewers; the internal export needs a service token and network restriction; reviewers never see the submitter's identity; snapshots are removed on account deletion unless covered by the approved-and-used rules in module 13.

## 9. Tests
| Test | Expected |
|---|---|
| Report on a pending job | 422 |
| Second report on the same job | 409 |
| Report on someone else's job | 404 |
| Same label as prediction | 400 |
| Normal user opens `/review/queue` | 403 |
| Reviewer approves their own report | 403 |
| Two reviewers decide the same item | one 200, one 409 |
| Export contains pending or rejected rows | never |
| 21st report in a day | 429 |
| Export without service token | 401/403 |

## 10. Done checklist
- [ ] Submission with all guards
- [ ] Queue, decision, stats and audit log
- [ ] Approved-only internal export with usage marking
- [ ] Abuse limits and self-review block
