# Core Module 03 — Bulk CSV Batches

## 1. Purpose
Accept a CSV of many emails, create one batch plus one job per row, and expose progress, per-row results and export.

## 2. Responsibilities / Non-goals
**Does:** stream-parse and validate CSV, create batch and jobs, publish all jobs, aggregate progress, export results, serve a template, retry failed rows.
**Does not:** classify (module 06). Gmail batches reuse the same batch model (module 04).

## 3. Interfaces
`POST /batches` · `GET /batches/:id` · `GET /batches/:id/jobs` · `GET /batches/:id/export` · `GET /batches/template` (API reference §6). Recommended addition: `POST /batches/:id/retry-failed` (the frontend phase-2 guide uses it).

## 4. CSV format
UTF-8 (BOM allowed). Header row required: `subject`, `body`; optional `id`. Limits: `MAX_CSV_ROWS` (5,000), `MAX_CSV_MB` (10), each `body` ≤ 50,000 chars. Header names matched case-insensitively and trimmed; unknown columns ignored.

## 5. Flow
```
upload → check extension and size → parse header
       → PASS 1: validate ALL rows (columns, empty body, length, encoding); collect up to 20 row errors
            any error → 400 CSV_INVALID with details; nothing created
       → create batch (processing, total)
       → insertMany jobs in chunks of 500 (ordered:false) with batchId, rowIndex, source:"csv"
       → publish job IDs in confirmed chunks of 200
       → 202 {id, total, status:"processing"}
```
Validate-everything-first means a bad file never creates partial work. The 10 MB file cap bounds memory for the validation pass.

## 6. Implementation notes
- `csv-parse` with `{columns:true, bom:true, skip_empty_lines:true}`; parser exceptions become `CSV_INVALID` rows. Row numbers are 1-based CSV lines (header = 1).
- Publishing failure handling: if the **first** chunk is not confirmed, delete the batch and its jobs and return `503`. If a later chunk fails, keep everything and let the sweeper (module 05) publish remaining `publishState:"pending"` jobs; still answer `202`.
- Batch status derived from jobs:
  - `processing` if any job is `queued|processing|retrying`
  - `completed` if all `completed`
  - `completed_with_errors` if all terminal and at least one `failed`
  - `failed` if all `failed`
- Counters: aggregate on read (`$group` by status for the `batchId`) with index `(batchId, status)`; summary (`spam`, `not_spam`) from `result.label`.
- Export streams CSV (`Content-Disposition: attachment`) with columns `row_id, subject, label, probability, language, link_summary, status`. Prevent spreadsheet formula injection: prefix cells starting with `= + - @` with `'`.
- Template: header plus two sample rows (English and Bengali).
- Retry failed: only `failed` jobs of this batch; reset `attempts:0`, `status:"queued"`, republish; write a `batch_retry` event.
- Per-user limit on simultaneous processing batches (e.g. 3) to prevent queue flooding.

## 7. Errors
`CSV_INVALID` (`details:[{row,issue}]`), `UNSUPPORTED_FILE`, `FILE_TOO_LARGE`, `QUEUE_UNAVAILABLE`, `NOT_FOUND`.

## 8. Security and privacy
Owner-scoped everywhere; formula-injection-safe export; error details contain row number and issue only (no row content); upload rate limit.

## 9. Tests
| Test | Expected |
|---|---|
| Valid 100-row CSV | 202 and 100 jobs |
| Missing `body` header | 400 `CSV_INVALID`, zero jobs |
| Row 7 has empty body | error lists row 7, nothing created |
| 5,001 rows | 400 |
| Quoted Bengali/Hindi fields with commas | parsed correctly |
| One failed job in the batch | `completed_with_errors` |
| Export cell `=cmd()` | prefixed with `'` |
| Retry failed | only failed jobs re-queued |
| Other user's batch | 404 |

## 10. Done checklist
- [ ] Validate-all-then-create flow
- [ ] Chunked insert and confirmed publish with sweeper fallback
- [ ] Status and summary aggregation correct
- [ ] Safe export, template and retry-failed
