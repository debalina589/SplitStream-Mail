# Core Module 02 — Jobs and Input Ingestion (Text and .eml)

## 1. Purpose
Turn a submitted email (typed text or `.eml` file) into a persisted job, publish it safely to the queue, and expose job status, results and history.

## 2. Responsibilities / Non-goals
**Does:** validate input, parse `.eml`, extract text and links, detect script-based language, create jobs, publish with confirmation, list/search/delete jobs.
**Does not:** classify (worker, module 06 with the model contract, module 07); parse CSV (module 03); read Gmail (module 04).

## 3. Interfaces
`POST /jobs` · `POST /jobs/eml` · `GET /jobs/:id` · `GET /jobs` · `DELETE /jobs/:id` (API reference §5).
Queue message: `{"jobId":"<id>","v":1}` (module 05).

## 4. Flow
```
validate → extract text/links → INSERT job (queued, publishState=pending)
        → publish (persistent + confirm) → UPDATE publishState=published
        → 202 {id, status:"queued"}
```
If publish fails or is not confirmed within 5 s: delete the job and return `503 QUEUE_UNAVAILABLE` (the user is told it was not submitted). If the publish succeeded but the confirm was lost, a duplicate message is harmless: workers claim atomically (module 05).

## 5. Implementation notes

### 5.1 Text submission
Zod: `subject` ≤ 300 optional; `body` 1–50,000 chars after trim; `classifier` optional, one of the values the active model advertises in its metadata (module 07), else default.
Job fields: `source:"text"`, `subject`, `body`, `preview`, `language`, `classifier`, `status:"queued"`, `attempts:0`, `maxAttempts:3`, `textHash` (SHA-256 of whitespace-collapsed lowercase text; used for duplicate analytics and for the ML team's test-set exclusion; never shown).
Strip null bytes and control characters (keep newlines and tabs).

### 5.2 `.eml` upload
- `multer` memory storage, `limits.fileSize = MAX_EML_MB`, exactly one `file` field.
- Check extension and sniff the first bytes for header-like lines (`Received:`, `From:`, `Subject:`, `Date:`, `MIME-Version:`); do not trust the MIME type alone.
- Parse with `mailparser` (`simpleParser`) with a 5 s timeout and a nested-depth guard.
- Extract `subject`, `text` (prefer text/plain; if only HTML, convert with `html-to-text` dropping scripts, styles and images), and a list of URLs (anchor `href`s and plain URLs) **before** any later processing.
- Attachments: record `{filename, contentType, size}` only. Never read, execute or store content.
- No text body found → `400 UNSUPPORTED_FILE`.
- Store `links[]` (max 200) and, if HTML was present, `anchorTexts[]` paired with each `href` (needed for the display-mismatch link indicator, module 08).

### 5.3 Language detection (`language.js`)
Rule-based, no external service:
| Script | Unicode range |
|---|---|
| Bengali | U+0980–U+09FF |
| Devanagari (Hindi) | U+0900–U+097F |
| Latin | A–Z, a–z |
Among letters: one script ≥ 80% → `bn` / `hi` / `en`; two scripts each ≥ 20% → `mixed`; fewer than 10 letters → `unknown`. Document the limitation: Latin-script Bengali/Hindi is labelled `en`. The worker uses the same rules (shared spec) so stored labels match what the model receives.

### 5.4 Reading jobs
- `GET /jobs/:id`: owner-scoped; `result` is `null` until `completed`; `error` is user-safe text only.
- `GET /jobs`: filters `status` (comma list), `source`, `label`, `language`, `q`, `from`, `to`, `sort`, pagination. Build the Mongo query from validated values only (no raw query objects → no NoSQL injection). `q` = escaped case-insensitive match on `subject` and `preview`, max 100 chars. Whitelist sort fields.
- List items omit full text and explanation; include `preview` (first 120 chars, whitespace collapsed).
- `DELETE /jobs/:id`: deletes the user's record only (never any email). Pending feedback for it is deleted; approved feedback follows module 13's rules.

### 5.5 Idempotency
`Idempotency-Key` header with a unique sparse index on `(userId, idempotencyKey)`; a repeated request returns the original `202` payload.

## 6. Errors
`VALIDATION_ERROR`, `UNSUPPORTED_FILE`, `FILE_TOO_LARGE`, `QUEUE_UNAVAILABLE`, `NOT_FOUND`, `RATE_LIMITED`.

## 7. Security and privacy
Never fetch URLs (no SSRF by design). Escaped regex for search. Do not log subject/body. Archive files renamed `.eml` fail the header sniff. Store extracted text only, never raw files.

## 8. Tests
| Test | Expected |
|---|---|
| Empty body | 400 |
| 50,001 characters | 400 |
| Bengali / Hindi body | saved with `bn` / `hi` |
| `.eml` with HTML and `<script>` | stored as plain text, script gone |
| `.eml` with attachment | metadata only, content never read |
| Zip renamed `.eml` | 400 `UNSUPPORTED_FILE` |
| Over-size file | 413 `FILE_TOO_LARGE` |
| Broker down | 503 and no job left `queued` |
| Same `Idempotency-Key` twice | one job |
| Other user's job | 404 |
| `q={"$ne":null}` | treated as plain text |

## 9. Done checklist
- [ ] Both submission paths create valid jobs and publish with confirm
- [ ] Language rules shared with the worker
- [ ] History query safe, paginated and indexed (module 12)
- [ ] Tests above pass
