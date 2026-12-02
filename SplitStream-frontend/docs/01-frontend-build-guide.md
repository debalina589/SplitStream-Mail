# SplitStream Mail — Frontend Build Guide

Source: Final Year Project Proposal, SEACOM Skill University (CSE). This guide covers the React frontend only. Backend contract is in `02-api-reference.md`; per-screen content is in `screen-XX-*.md`.

---

## 1. Frontend Purpose

The frontend lets users:
- Log in and see **only their own** private history.
- Check email by **typed text**, **.eml upload**, **CSV bulk upload**, and a **read-only Gmail connection** (selected emails).
- See a **Spam / Not Spam** prediction, **influential text features**, and a **separate suspicious-link result**.
- **Report incorrect results** (feedback).
- (Reviewer role) accept/reject corrections; (Admin role) view model versions and worker scaling.

## 2. Non-Negotiable Product Rules (UI must enforce)

1. A **Not Spam** result is never shown as "safe". Always show the disclaimer: *"Not Spam is a prediction, not proof of safety."*
2. Link indicators are shown **separately** from the spam prediction (own card/section, own badge).
3. Explanations are labelled *"Model influence — not the true reason an email is malicious."*
4. No UI action may delete, send, or modify emails. Gmail is **read-only**.
5. Uploaded HTML is rendered as **escaped plain text**, never executed. Links are **never auto-opened** and are displayed as non-clickable text by default (copy button only, or click-through with a warning modal).
6. Errors for unsupported files/rejected access must be explicit — no silent failures.
7. Never present performance targets (e.g. F1 ≥ 0.90) as achieved results anywhere in the UI.

## 3. Tech Stack

| Concern | Choice |
|---|---|
| Framework | React 18 + Vite |
| Language | JavaScript (TypeScript optional) |
| Routing | React Router v6 |
| Server state | TanStack Query (polling job status) |
| Forms | React Hook Form + Zod |
| HTTP | Axios (cookie sessions, `withCredentials: true`) |
| Styling | Tailwind CSS (or CSS Modules) + CSS variables |
| Charts | Recharts (admin metrics) |
| i18n | react-i18next (UI labels: English, Bengali, Hindi — optional) |
| Tests | Vitest + React Testing Library; Playwright for key flows |

Fonts must support Unicode: use **Noto Sans**, **Noto Sans Bengali**, **Noto Sans Devanagari** so Bengali/Hindi email text renders correctly.

## 4. Project Structure

```
frontend/
├─ src/
│  ├─ main.jsx
│  ├─ App.jsx
│  ├─ routes/
│  │   ├─ AppRoutes.jsx
│  │   ├─ ProtectedRoute.jsx        // requires session
│  │   └─ RoleRoute.jsx             // reviewer/admin only
│  ├─ api/
│  │   ├─ client.js                 // axios instance
│  │   ├─ auth.js  jobs.js  batches.js  gmail.js
│  │   ├─ feedback.js  review.js  models.js  workers.js  account.js
│  ├─ hooks/
│  │   ├─ useAuth.js  useJobPolling.js  useBatchPolling.js  useDebounce.js
│  ├─ components/
│  │   ├─ layout/ (AppShell, Sidebar, Topbar, PageHeader)
│  │   ├─ common/ (Button, Card, Badge, Modal, Toast, Spinner, EmptyState, ErrorState, Pagination, FileDropzone, ConfirmDialog)
│  │   ├─ results/ (PredictionBadge, ConfidenceBar, FeatureContributionChart, LinkIndicatorsCard, DisclaimerBanner, ReportIncorrectModal)
│  │   ├─ jobs/ (JobStatusPill, JobTable, AttemptsIndicator)
│  │   └─ admin/ (WorkerGauge, QueueChart, ModelVersionCard, MetricsTable)
│  ├─ pages/                        // one per screen (see screen docs)
│  ├─ store/ (auth context, UI prefs)
│  ├─ styles/ (tokens.css, globals.css)
│  ├─ utils/ (formatters.js, fileValidators.js, errors.js)
│  └─ i18n/
├─ .env.example                     // VITE_API_BASE_URL=http://localhost:4000/api/v1
└─ package.json
```

## 5. Routes and Access

| Path | Screen | Access |
|---|---|---|
| `/login` | S01 Login | public |
| `/register` | S02 Register | public |
| `/` | S03 Dashboard | user |
| `/check/text` | S04 Check Text | user |
| `/check/eml` | S05 Upload .eml | user |
| `/check/bulk` | S06 Bulk CSV | user |
| `/check/gmail` | S07 Gmail Connect & Select | user |
| `/jobs/:jobId` | S08 Result Detail | user (owner) |
| `/history` | S09 History | user |
| `/batches/:batchId` | S10 Batch Detail | user (owner) |
| `/settings` | S11 Settings & Privacy | user |
| `/review` | S12 Feedback Review | reviewer, admin |
| `/admin/models` | S13 Model Versions | admin |
| `/admin/workers` | S14 Workers & Scaling | admin |
| `*` | S15 Not Found / Forbidden | all |

Guards: `ProtectedRoute` redirects to `/login?next=<path>` when no session. `RoleRoute` shows S15 (403 variant) if role insufficient.

## 6. Design Tokens

```css
:root{
  --color-bg:#f7f8fa; --color-surface:#fff; --color-text:#1b1f24; --color-muted:#5d6672;
  --color-primary:#2557d6; --color-primary-hover:#1c46b0;
  --color-spam:#c62828;     --color-spam-bg:#fdecea;
  --color-notspam:#2e7d32;  --color-notspam-bg:#e8f5e9;
  --color-warn:#b26a00;     --color-warn-bg:#fff4e0;
  --color-info:#0b6b8a;     --color-info-bg:#e3f4f9;
  --radius:10px; --shadow:0 1px 3px rgba(0,0,0,.1);
  --font-ui:"Noto Sans","Noto Sans Bengali","Noto Sans Devanagari",system-ui,sans-serif;
}
@media (prefers-color-scheme: dark){ /* dark overrides */ }
```

Colour is never the only signal: badges also carry text and an icon (✔ / ⚠ / ✖).

## 7. Shared Components — Specs

| Component | Props | Notes |
|---|---|---|
| `PredictionBadge` | `label: "Spam"\|"Not Spam"`, `confidence?` | Not Spam badge is green but always paired with `DisclaimerBanner` on detail pages |
| `JobStatusPill` | `status` | States: `queued`, `processing`, `retrying`, `completed`, `failed` |
| `AttemptsIndicator` | `attempts`, `max=3` | Shows "Attempt 2 of 3" when retrying |
| `FeatureContributionChart` | `features[{term, contribution}]` | Horizontal bars; positive → Spam (red), negative → Not Spam (green); top 10 |
| `LinkIndicatorsCard` | `links[{url, indicators[], severity}]` | Separate from prediction; URLs shown as text |
| `ReportIncorrectModal` | `jobId`, `currentLabel` | Select correct label + optional comment |
| `FileDropzone` | `accept`, `maxSizeMB`, `onFile` | Validates extension + size client-side before upload |
| `DisclaimerBanner` | `variant` | Reusable disclaimers (see §2) |
| `EmptyState` / `ErrorState` | `title, message, action` | Every list/table must use them |

## 8. State, Data Fetching and Polling

- Auth: `GET /auth/me` on app load → store `{id, name, email, role}` in context.
- Job polling (`useJobPolling(jobId)`): poll `GET /jobs/:id` every **1.5 s**, back off to 5 s after 30 s; stop on `completed` or `failed`; stop on unmount.
- Batch polling: `GET /batches/:id` every 2 s while `status` is `processing`.
- Admin worker page: poll `GET /admin/workers` every 5 s.
- Query cache keys: `['me']`, `['jobs', filters]`, `['job', id]`, `['batch', id]`, `['gmail','messages', cursor]`, `['review','queue']`, `['models']`, `['workers']`.
- Mutations invalidate relevant keys (e.g. after submit → `['jobs']`).

## 9. Input Validation (client side — server remains authoritative)

| Input | Rule |
|---|---|
| Subject | optional, ≤ 300 chars |
| Body text | required, 1 – 50,000 chars; trim whitespace |
| `.eml` | extension `.eml`, ≤ 5 MB, MIME `message/rfc822` or `text/plain` |
| CSV | extension `.csv`, ≤ 10 MB, UTF-8; required columns `subject`, `body`; optional `id`; ≤ 5,000 rows (configurable via `/config`) |
| Password | ≥ 10 chars, upper + lower + digit |
| Email | RFC-valid format |

Show server errors by `error.code` (see API doc §3) mapped to friendly messages via `utils/errors.js`.

## 10. Security Requirements in the Frontend

- Session cookie `HttpOnly; Secure; SameSite=Lax`; frontend never stores tokens in `localStorage`.
- CSRF: send `X-CSRF-Token` header (read from `GET /auth/csrf`) on all mutating requests.
- Render all email content as text nodes (React default escaping). **Never** use `dangerouslySetInnerHTML` for email content.
- Gmail OAuth: redirect-based; the frontend never sees Google tokens.
- On 401 → clear auth context, redirect to `/login`. On 403 → show forbidden screen.
- Don't log email content to the console or analytics.

## 11. Accessibility and Responsiveness

- WCAG 2.1 AA: keyboard operable, visible focus rings, `aria-live="polite"` for job status changes, labels on all inputs, contrast ≥ 4.5:1.
- Breakpoints: mobile < 640 px (sidebar becomes drawer), tablet 640–1024, desktop > 1024.
- Tables become stacked cards on mobile.
- Set `lang` attribute on email-content blocks (`en`, `bn`, `hi`) so screen readers/fonts switch correctly.

## 12. Build Order (maps to 8–13 week plan)

1. Scaffold, tokens, layout shell, auth screens (S01–S02), `ProtectedRoute`.
2. Shared components + API client + mock server (MSW) so the UI works before the backend.
3. S04 Check Text + S08 Result Detail (first working end-to-end path — matches "integrate one working email path first").
4. S09 History, S05 .eml, S06 Bulk CSV + S10 Batch Detail.
5. S07 Gmail connect/select; S11 Settings (disconnect, delete data).
6. Feedback modal + S12 Review.
7. Admin: S13 Models, S14 Workers.
8. Accessibility pass, i18n, tests, demo polish.

## 13. Testing Checklist (aligned to proposal evaluation)

- Every input path submits, shows status, shows result, appears in history.
- Explanations and link indicators render separately and correctly for en/bn/hi samples.
- Feedback submit works; duplicate submit prevented.
- Unauthorized access (other user's `jobId`) shows 403/404, no data leak.
- Invalid file types/sizes rejected with clear message.
- Retrying and failed job states render correctly.
- Gmail disconnect works and UI reflects revoked state.
- Usability: 5 test users complete basic tasks without help; record issues.

## 14. Environment

```
VITE_API_BASE_URL=http://localhost:4000/api/v1
VITE_POLL_INTERVAL_MS=1500
VITE_ENABLE_MOCKS=false
```

Run: `npm i && npm run dev` · Build: `npm run build` · Test: `npm test`.
