# SplitStream Mail — Phase 2: History, Input Methods, Gmail, Settings

Prerequisite: Phase 1 is done (`04-next-steps-phase-1-first-working-path.md`): login, dashboard (minimal), Check Text, Result Detail, common components and app shell all work against the mock API.

**Goal of Phase 2:** every way of submitting an email works, users can find past checks, and users control their data.

| Order | Work | Screen spec | Est. |
|---|---|---|---|
| 1 | Shared building blocks (FileDropzone, Pagination, JobTable, useDebounce, URL filters) | `01-frontend-build-guide.md` §7 | 1 day |
| 2 | History (S09) | `screen-09-history.md` | 1.5 days |
| 3 | Upload .eml (S05) | `screen-05-upload-eml.md` | 1 day |
| 4 | Bulk CSV (S06) + Batch Detail (S10) | `screen-06`, `screen-10` | 2.5 days |
| 5 | Gmail connect and select (S07) | `screen-07-gmail.md` | 2 days |
| 6 | Settings and Privacy (S11) | `screen-11-settings-privacy.md` | 1.5 days |
| 7 | Dashboard completion (S03) | `screen-03-dashboard.md` | 1 day |
| 8 | Tests, QA, backend contract check | — | 1.5 days |

Commit after every step. Use one branch per screen (`feature/history`, `feature/upload-eml`, …).

---

## Step 1 — Shared building blocks

### 1.1 `useDebounce`
```js
import { useEffect, useState } from 'react';
export function useDebounce(value, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
```

### 1.2 `FileDropzone` (components/common)
Props: `accept` (e.g. `.eml`), `maxSizeMB`, `onFile(file)`, `validate(file) → string|null`, `disabled`, `label`.

Behaviour:
- Drag-over highlight, click or Enter/Space opens the file picker (use a visually hidden `<input type="file">` plus a `<label>`).
- Accepts exactly one file; if more than one dropped → error "Upload one file at a time."
- Runs `validate` before calling `onFile`; shows the error in a `role="alert"` region.
- After selection shows a file chip (name, size, × remove).

### 1.3 `Pagination`
Props: `page`, `totalPages`, `onChange`, `pageSize`, `onPageSizeChange`. Buttons: Previous, page numbers (window of 5), Next; `aria-current="page"` on the active one.

### 1.4 `JobTable`
Props: `jobs`, `selectable`, `selectedIds`, `onSelect`, `onDelete`, `showBatchLink`. Columns per `screen-09-history.md`. Below 640 px render as cards. Result cell uses `PredictionBadge` when completed, otherwise `JobStatusPill`.

### 1.5 Filters in the URL
Keep filters in `useSearchParams` so refresh and back button work:
```js
const [params, setParams] = useSearchParams();
const filters = {
  q: params.get('q') || '', label: params.get('label') || '', status: params.get('status') || '',
  source: params.get('source') || '', language: params.get('language') || '',
  from: params.get('from') || '', to: params.get('to') || '',
  page: Number(params.get('page') || 1), pageSize: Number(params.get('pageSize') || 20),
};
const update = (patch) => setParams((p) => { const n = new URLSearchParams(p);
  Object.entries({ ...patch, page: patch.page ?? 1 }).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); return n; });
```

### 1.5 Config hook
```js
// api/config.js + hooks
export const getConfig = () => api.get('/config').then((r) => r.data.data);
export const useConfig = () => useQuery({ queryKey: ['config'], queryFn: getConfig, staleTime: Infinity });
```
All file-size and row limits come from here. Never hard-code them.

**Done when:** each block has a unit test, and a temporary dev page shows FileDropzone and Pagination in each state.

---

## Step 2 — History (S09)

1. `api/jobs.js` already has `listJobs` and `deleteJob`.
2. Build `HistoryPage.jsx`:
   - Filter bar (search with debounce, Result, Status, Source, Language, date range, Sort, Reset).
   - `useQuery(['jobs', filters], () => listJobs(toParams(filters)), { keepPreviousData: true })`.
   - Table via `JobTable`, pagination, page-size selector.
   - Bulk delete: select rows → "Delete selected (n)" → `ConfirmDialog` ("Your actual emails are not affected.") → `Promise.allSettled` over `deleteJob`, report how many succeeded, invalidate `['jobs']`.
3. States: loading skeleton, `EmptyState` for no records vs no filter match (different copy and action), `ErrorState` with retry.
4. Auto-refresh: if any visible row is queued/processing/retrying, refetch every 3 s (`refetchInterval` function).

### Mock handler upgrade (`handlers.js`)
Make `GET /jobs` honour query params so you can really test filtering:
```js
http.get(`${base}/jobs`, ({ request }) => {
  const u = new URL(request.url);
  const q = (u.searchParams.get('q') || '').toLowerCase();
  const label = u.searchParams.get('label');
  const page = +u.searchParams.get('page') || 1;
  const pageSize = +u.searchParams.get('pageSize') || 20;
  let list = Object.values(jobs).sort((a, b) => b.created - a.created);
  if (q) list = list.filter((j) => (j.subject + j.body).toLowerCase().includes(q));
  if (label) list = list.filter((j) => j.result?.label === label);
  const total = list.length;
  return HttpResponse.json({
    data: list.slice((page - 1) * pageSize, page * pageSize),
    meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  });
}),
```
Seed `jobs` with 60 sample records (mix of en/bn/hi, spam/not spam, sources) in `mocks/data.js` so pagination is testable.

**Done when:** every filter changes the URL and results; refresh keeps the filters; deleting updates the list; mobile shows cards; empty and no-match states differ.

---

## Step 3 — Upload .eml (S05)

1. `validateEml` already exists in `utils/fileValidators.js`; add a test for each message (wrong extension, empty, > 5 MB).
2. Build `UploadEmlPage.jsx`:
   - `FileDropzone accept=".eml"` using `validateEml` (take max MB from `useConfig`).
   - Collapsible "How to get a .eml file".
   - Always-visible safety notes from the screen doc.
   - Submit with progress bar:
```jsx
const [progress, setProgress] = useState(0);
const mutation = useMutation({
  mutationFn: (file) => uploadEml(file, setProgress),
  onSuccess: ({ id }) => navigate(`/jobs/${id}`),
});
```
   - Error mapping with `friendlyError`; keep the selected file on failure; "Retry" button on network failure.
3. Mock handler: `POST /jobs/eml` reads the `FormData` file as text (`await request.formData()`), creates a job with `source: 'eml'`, subject from a `Subject:` line if present. A file named `bad.eml` returns 400 `UNSUPPORTED_FILE`.

**Done when:** a valid .eml reaches Result Detail; each client validation message appears; upload progress shows; `bad.eml` shows the server error and keeps the file.

---

## Step 4 — Bulk CSV (S06) and Batch Detail (S10)

### 4.1 CSV preview parsing (client side)
Install a parser (needs network): `npm install papaparse` (types optional). Parse only the first rows for preview:
```js
import Papa from 'papaparse';
export function previewCsv(file, cb) {
  Papa.parse(file, { header: true, preview: 5, skipEmptyLines: true, encoding: 'UTF-8',
    complete: (res) => cb({ rows: res.data, fields: res.meta.fields || [], errors: res.errors }) });
}
export const missingColumns = (fields) => ['subject', 'body'].filter((c) => !fields.includes(c));
```
Row count: parse the whole file with `Papa.parse(file, { header: true, skipEmptyLines: true, worker: true, complete })` to count rows, or count newlines for a quick estimate. The server remains authoritative.

### 4.2 `BulkCsvPage.jsx`
- Format card with required columns, limits from `useConfig`, "Download template" (`GET /batches/template`).
- `FileDropzone accept=".csv"`; after selection show preview table (first 5 rows, body truncated to 80 chars) and highlighted missing columns.
- Check all → `POST /batches` → navigate to `/batches/:id`.
- On `CSV_INVALID` show the "Row · Problem" table (max 20 rows, "and N more") and submit nothing.
- Helper text: "Speed depends on available workers." (do not promise speed).

### 4.3 `BatchDetailPage.jsx`
- `useBatchPolling(batchId)`: refetch every 2 s while `status === 'processing'`, stop otherwise.
- Progress card: bar, counters (Queued, Checking, Retrying, Done, Failed), spam/not spam summary with note "Counts are model predictions."
- Status banners per the screen doc (processing, completed, completed_with_errors, failed).
- Results table from `GET /batches/:id/jobs` with filters (status, result, search) and 25/page pagination.
- "Export results (CSV)": trigger download via a normal link to the export endpoint (`href` to the API URL; same-origin cookies authorise it).
- "Retry failed" re-queues failed rows as a new batch (needs a backend endpoint; if not ready, hide the button and note it in the issue list).

### 4.4 Mock handlers
Create a batch store; progress advances with time since creation (e.g. 1 job per 300 ms):
```js
http.post(`${base}/batches`, async ({ request }) => {
  const form = await request.formData();
  const file = form.get('file');
  const text = await file.text();
  const rows = text.trim().split('\n').length - 1;
  const id = `b${Date.now()}`;
  batches[id] = { id, fileName: file.name, source: 'csv', total: rows, created: Date.now() };
  return HttpResponse.json({ data: { id, total: rows, status: 'processing' } }, { status: 202 });
}),
http.get(`${base}/batches/:id`, ({ params }) => {
  const b = batches[params.id];
  if (!b) return HttpResponse.json({ error: { code: 'NOT_FOUND' } }, { status: 404 });
  const done = Math.min(b.total, Math.floor((Date.now() - b.created) / 300));
  const failed = done > 5 ? 1 : 0;
  return HttpResponse.json({ data: { ...b, completed: done - failed, failed, queued: b.total - done,
    status: done >= b.total ? 'completed_with_errors' : 'processing',
    summary: { spam: Math.floor(done * 0.3), not_spam: done - Math.floor(done * 0.3) } } });
}),
```
Also mock `GET /batches/:id/jobs`, `GET /batches/template` and a `CSV_INVALID` case (CSV without a `body` header).

**Done when:** a 200-row CSV shows live progress and ends in a correct summary; invalid CSV shows the row table and submits nothing; leaving the page and returning keeps progress; export downloads a CSV; polling stops at the end.

---

## Step 5 — Gmail connect and select (S07)

1. API module `api/gmail.js`: `getGmailStatus`, `getGmailConnectUrl`, `listGmailMessages({cursor,q,pageSize})`, `checkGmailMessages(ids)`, `disconnectGmail`.
2. `GmailPage.jsx` has three states driven by `GET /gmail/status` and error codes:
   - **Not connected:** explanation list, "Connect Gmail" → get `authUrl`, `window.location.assign(authUrl)`. Handle `?connected=1` (toast) and `?error=access_denied` (alert, nothing connected) on return.
   - **Connected:** header (address, "Read-only" badge, Disconnect with `ConfirmDialog`), search (debounced), message table with checkboxes, "Load more" using `nextCursor`, "Check selected" (max 25).
   - **Revoked (`GMAIL_REVOKED`):** banner plus Reconnect; hide the list.
3. Selection state: keep a `Set` of message IDs outside the page list so it survives "Load more". Show the counter "n selected (max 25)" and disable the button above 25.
4. Render From, Subject and Snippet as text only.
5. `RATE_LIMITED`: show "try again in {Retry-After} seconds" using the response header, and disable the button until the countdown ends.
6. Submit → `POST /gmail/check` → navigate to `/batches/:batchId`.

### Test without a real Google account
Mock `GET /gmail/connect` to return `{ authUrl: '/check/gmail?connected=1' }` and flip a `gmailConnected` flag; seed 40 messages in `mocks/data.js`. Add a switch: when search text is `__revoked__` return 423 `GMAIL_REVOKED`, and when `__limit__` return 429 with `Retry-After: 10`.

### Real Gmail setup (start early — the proposal flags provider verification as a delay risk)
Ask the backend teammate to: create a Google Cloud project, enable Gmail API, configure the OAuth consent screen, request **only** the read-only scope, add test users, and register the redirect URI. Frontend needs no Google keys.

**Done when:** all three states and both error codes render; selection persists across pages; the connect redirect returns correctly; the UI never offers any action that modifies the mailbox.

---

## Step 6 — Settings and Privacy (S11)

Build `SettingsPage.jsx` with sections as tabs (use route hash or `?tab=`): Profile, Password, Connected email, Your data, Danger zone, Display.

| Section | Implementation notes |
|---|---|
| Profile | `PUT /account/profile` (add to API if missing); editable name, read-only email |
| Password | `PUT /account/password`; reuse password rules component from Register |
| Connected email | reuse status and Disconnect from S07; toast "Saved results remain in your history." |
| Your data | "Download my data" → `GET /account/export` (file download); "Delete my check history" requires typing `DELETE` in the confirm dialog |
| Danger zone | "Delete my account" modal: password field + acknowledgement checkbox → `DELETE /account` → logout, redirect to `/login` |
| Display | UI language via `i18n.changeLanguage`, theme (system/light/dark) saved in `localStorage` inside `try/catch` |

Rules:
- Each section saves independently with inline "Saved" or error.
- Destructive actions always need explicit confirmation; disable the confirm button until requirements are met.
- Replace the retention statement placeholder with the project's documented retention period once the team decides it.

**Done when:** each section works against the mock; wrong current password shows an error; the typed-`DELETE` guard works; delete account logs the user out.

---

## Step 7 — Dashboard completion (S03)

Add what Phase 1 skipped:
- Stat tiles (Total, Spam, Not Spam, Failed) for the last 30 days. Prefer a backend `meta.summary`; until then compute from `GET /jobs` with a date filter and large page size, and note this in the issues list.
- "In progress" panel: `GET /jobs?status=queued,processing,retrying`, refetch every 3 s, link each item to its detail or batch.
- Gmail card shows live connection status from `GET /gmail/status`.
- System health banner from `GET /health` (poll every 30 s): amber "Queue unavailable — new checks paused"; the Check screens must then disable submit with a tooltip.

Create a `useHealth()` hook and use it in `Topbar`, `Dashboard` and all submit screens so the behaviour is consistent.

**Done when:** setting the mock health to `queue: 'down'` pauses all submissions and shows the banner everywhere.

---

## Step 8 — Tests, QA and contract check

### 8.1 Automated tests to add
| Area | Tests |
|---|---|
| FileDropzone | rejects wrong type/size/multiple files; calls `onFile` for valid |
| fileValidators | all messages for `.eml` and `.csv` |
| History | filters update URL; no-match vs empty states; bulk delete confirm |
| Bulk CSV | missing-column detection, `CSV_INVALID` table, row limit message |
| Batch polling | stops at terminal status |
| Gmail | selection persists across Load more; max 25 enforced; revoked state |
| Settings | DELETE-typing guard; password mismatch |
| Playwright e2e | (a) upload .eml → result, (b) CSV → batch progress → export, (c) Gmail connect → check 3 messages, (d) history filter and delete |

### 8.2 Manual QA checklist
| # | Check | Pass |
|---|---|---|
| 1 | 2,000-row CSV page stays responsive (table paginated) | ☐ |
| 2 | Bengali/Hindi CSV with quotes and commas previews correctly | ☐ |
| 3 | Non-UTF-8 CSV shows the encoding message | ☐ |
| 4 | An .eml containing HTML and `<script>` shows literal text | ☐ |
| 5 | Another user's `/jobs/:id` or `/batches/:id` shows the 404 page (test with two mock users) | ☐ |
| 6 | Gmail UI has no delete/send/modify action anywhere | ☐ |
| 7 | Browser back/forward restores History filters | ☐ |
| 8 | Keyboard-only use of the dropzone, table checkboxes and dialogs | ☐ |
| 9 | Offline banner appears and submit buttons are disabled | ☐ |
| 10 | No console errors; Lighthouse accessibility ≥ 90 on History and Batch pages | ☐ |

### 8.3 Backend contract check
Meet the backend teammate with `02-api-reference.md` and verify, in this order: `GET /jobs` filters and pagination, `POST /jobs/eml`, `POST /batches` and `GET /batches/:id`, `GET /batches/:id/export`, `/gmail/*`, `/account/*`. Switch `VITE_ENABLE_MOCKS=false` per endpoint group (or run MSW with `onUnhandledRequest: 'bypass'` so real endpoints take over as they are implemented). Record each mismatch as an issue and update the API document, not only the code.

---

## Definition of Done for Phase 2

- Every input path (text, .eml, CSV, Gmail) submits, shows status, shows results and appears in history.
- History filtering, pagination and deletion work; settings and data-deletion controls work.
- All "Done when" conditions pass, QA checklist complete, tests green, lint clean.
- Screens match their `screen-XX` documents; all differences are written down.
- Merged to `dev` by pull request with screenshots and a short demo recording.

## Common mistakes to avoid
- Parsing the whole CSV in the main thread (use `worker: true` or only preview rows).
- Losing Gmail selections when loading more pages.
- Letting the batch poller run after completion or after leaving the page.
- Hard-coding file limits instead of using `/config`.
- Making export links open email content in the browser instead of downloading.
- Showing "Delete" actions that imply the actual email is deleted; always say "record".
- Treating Gmail OAuth as a frontend task; tokens never touch the browser.

## What comes next (Phase 3 preview)
| Order | Work | Spec |
|---|---|---|
| 1 | Feedback Review (reviewer) | `screen-12-feedback-review.md` |
| 2 | Model Versions (admin) | `screen-13-model-versions.md` |
| 3 | Workers and Scaling (admin) | `screen-14-workers-scaling.md` |
| 4 | Error pages and boundaries polish | `screen-15-error-pages.md` |
| 5 | i18n, accessibility audit, performance, e2e suite, demo script | `01-frontend-build-guide.md` §11–13 |
