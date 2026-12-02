# SplitStream Mail — Next Steps: Phase 1 (First Working Path)

You finished setup (`03-frontend-setup-guide.md`). This document is what to do next.

**Goal of Phase 1:** one complete, working path in the browser against the mock API:

`Login → Dashboard → Check Text → live status → Result Detail → Report incorrect result`

This follows the proposal's risk mitigation: *"integrate one working email path before adding more modules."* Everything after Phase 1 (history, .eml, CSV, Gmail, review, admin) reuses what you build here.

Estimated time: 4–6 working days for one developer. Commit after every step.

---

## Step 0 — Make the app compile (stub pages) — 15 min

`AppRoutes.jsx` imports every page, so the app fails until each file exists. Create placeholders first, then replace them one by one.

```bash
# run from frontend/ in Git Bash / WSL / Linux / macOS
for p in \
 auth/LoginPage auth/RegisterPage check/DashboardPage check/CheckTextPage check/UploadEmlPage \
 check/BulkCsvPage check/GmailPage jobs/ResultDetailPage history/HistoryPage batches/BatchDetailPage \
 settings/SettingsPage review/FeedbackReviewPage admin/ModelVersionsPage admin/WorkersScalingPage \
 errors/NotFoundPage errors/ForbiddenPage; do
  name=$(basename $p)
  printf "export default function %s(){ return <h1>%s</h1>; }\n" "$name" "$name" > "src/pages/$p.jsx"
done
```

Create the layout stub `src/components/layout/AppShell.jsx`:

```jsx
import { Outlet } from 'react-router-dom';
export default function AppShell() { return <Outlet />; }
```

Create `src/App.jsx`:

```jsx
import AppRoutes from './routes/AppRoutes';
export default function App() { return <AppRoutes />; }
```

Run `npm run dev`. **Done when:** the app loads, `/login` shows "LoginPage", `/` redirects to `/login`.

Commit: `git add -A && git commit -m "chore: stub pages and routes compile"`

---

## Step 1 — Common components — Day 1

Build these in `src/components/common/`. Keep them small, accessible and unstyled-by-opinion (Tailwind classes using tokens).

| Component | Props | Must do |
|---|---|---|
| `Button` | `variant` (primary/secondary/danger), `loading`, `disabled`, `...rest` | spinner when `loading`; `disabled` while loading; visible focus ring |
| `Card` | `title?`, `children`, `className` | white surface, radius, shadow |
| `Badge` | `tone` (spam/notspam/warn/info/neutral), `children` | text + icon, never colour only |
| `Spinner` | `label` | `role="status"`, visually hidden label |
| `EmptyState` | `title`, `message`, `action?` | centered |
| `ErrorState` | `message`, `onRetry` | shows Retry button |
| `Modal` | `open`, `onClose`, `title`, `children` | focus trap, Esc closes, `aria-modal` |
| `ConfirmDialog` | `open`, `title`, `message`, `confirmLabel`, `onConfirm`, `onCancel`, `danger` | built on Modal |
| `Toast` + `useToast` | context provider | `aria-live="polite"`, auto-dismiss 4 s |
| `FormField` | `label`, `error`, `hint`, `children` | links label and error with `aria-describedby` |

Reference implementation for `Button`:

```jsx
import clsx from 'clsx';

export default function Button({ variant = 'primary', loading = false, disabled, children, className, ...rest }) {
  const styles = {
    primary: 'bg-primary text-white hover:bg-[var(--color-primary-hover)]',
    secondary: 'bg-white border border-gray-300 text-[var(--color-text)] hover:bg-gray-50',
    danger: 'bg-[var(--color-spam)] text-white hover:opacity-90',
  };
  return (
    <button
      className={clsx('inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 font-semibold disabled:opacity-50 disabled:cursor-not-allowed', styles[variant], className)}
      disabled={disabled || loading}
      aria-busy={loading}
      {...rest}
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />}
      {children}
    </button>
  );
}
```

Reference `Badge`:

```jsx
import clsx from 'clsx';
const tones = {
  spam: 'bg-[var(--color-spam-bg)] text-[var(--color-spam)]',
  notspam: 'bg-[var(--color-notspam-bg)] text-[var(--color-notspam)]',
  warn: 'bg-[var(--color-warn-bg)] text-[var(--color-warn)]',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info)]',
  neutral: 'bg-gray-100 text-gray-700',
};
export default function Badge({ tone = 'neutral', children }) {
  return <span className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-semibold', tones[tone])}>{children}</span>;
}
```

Wrap the app with `ToastProvider` in `main.jsx`.

**Done when:** a temporary `/dev/components` route (remove later) shows every component in each state.

---

## Step 2 — App shell (layout) — Day 1–2

Spec: `screen-00-index-and-shared-layout.md`.

Build in `src/components/layout/`:
- `Topbar` — logo, page title, `/health` status dot, user menu (name, role badge, Settings, Log out).
- `Sidebar` — Dashboard, Check Email (Text, .eml, Bulk CSV, Gmail), History, Settings; show *Review* for reviewer/admin; *Models* and *Workers* for admin. Mobile: drawer with hamburger.
- `AppShell` — Topbar + Sidebar + `<Outlet />` + global footer line:
  *"Predictions can be wrong. Not Spam is not proof of safety. SplitStream Mail never deletes, sends or changes your email."*
- `PageHeader` — `title`, `subtitle`, `actions`.

```jsx
// AppShell.jsx (outline)
export default function AppShell() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex flex-col">
        <Topbar onMenu={() => setOpen(true)} />
        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto"><Outlet /></main>
        <footer className="p-4 text-sm text-[var(--color-muted)]">…global disclaimer…</footer>
      </div>
    </div>
  );
}
```

Use role checks from `useAuth()` for menu items; use `NavLink` for active styling.

**Done when:** every route renders inside the shell; sidebar collapses on a 375 px viewport; keyboard Tab reaches all links; logout works.

---

## Step 3 — Login and Register (S01, S02) — Day 2

Spec: `screen-01-login.md`, `screen-02-register.md`.

1. Create Zod schemas:
```js
import { z } from 'zod';
export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});
export const registerSchema = z.object({
  name: z.string().min(2, 'Enter your name.').max(80),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(10).regex(/[a-z]/).regex(/[A-Z]/).regex(/\d/, "Password doesn't meet the rules."),
  confirm: z.string(),
  consent: z.literal(true, { errorMap: () => ({ message: 'Please accept to continue.' }) }),
}).refine((v) => v.password === v.confirm, { path: ['confirm'], message: "Passwords don't match." });
```
2. Build forms with `react-hook-form` + `zodResolver`.
3. Login: call `useAuth().login`, then `navigate(next || '/')`. Map errors with `friendlyError`.
4. Register: add the `POST /auth/register` handler to `src/mocks/handlers.js`:
```js
http.post(`${base}/auth/register`, async ({ request }) => {
  const { name, email } = await request.json();
  me = { id: 'u1', name, email, role: 'user', gmail: { connected: false } };
  return HttpResponse.json({ data: me }, { status: 201 });
}),
```
5. Redirect already-logged-in users away from `/login` and `/register`.

**Done when:** all validation messages from the screen docs appear; wrong-credentials alert works (temporarily make the mock return 401 for password `wrong`); successful login lands on the dashboard.

---

## Step 4 — Minimal Dashboard (S03) — Day 2–3

Spec: `screen-03-dashboard.md`. For Phase 1 build only:
- Greeting.
- The four quick-start cards (Gmail card shows "Not connected" for now).
- Recent checks (latest 5) from `GET /jobs?pageSize=5`, with `EmptyState` when none.

Skip stat tiles, in-progress list and health banner until Phase 2.

**Done when:** new user sees the empty state; after you create a job it appears in Recent checks.

---

## Step 5 — Check Text (S04) — Day 3

Spec: `screen-04-check-text.md`.

Build `CheckTextPage.jsx`:
- Fields: Subject, Body (counter "0 / 50,000"), collapsed **Advanced options** with classifier select.
- "Try a sample" fills a harmless English sample.
- Submit: `useMutation(createTextJob)` → on success `navigate('/jobs/' + id)`.
- Errors: `QUEUE_UNAVAILABLE` alert keeps the form values.

```jsx
const mutation = useMutation({
  mutationFn: createTextJob,
  onSuccess: ({ id }) => navigate(`/jobs/${id}`),
});
```

Add a mock handler variant to test the failure: when body contains `__queue_down__` return 503 `QUEUE_UNAVAILABLE`.

**Done when:** empty body blocked with the exact message; 50,001 chars blocked; Bengali and Hindi text can be typed and render correctly; double-click on submit creates only one job.

---

## Step 6 — Result Detail (S08) — Day 3–5 (core screen)

Spec: `screen-08-result-detail.md`. Build the result components first in `components/results/` and `components/jobs/`.

| Component | Notes |
|---|---|
| `JobStatusPill` | statuses: queued, processing, retrying, completed, failed (copy in `screen-00`) |
| `AttemptsIndicator` | "Attempt n of 3" |
| `PredictionBadge` | Spam ✖ red / Not Spam ✔ green |
| `ConfidenceBar` | "Model confidence: 93%" + note it's not a guarantee |
| `DisclaimerBanner` | variants D1–D4 from `screen-00` |
| `FeatureContributionChart` | top 10 terms, Recharts horizontal `BarChart`, red positive / green negative, `lang` kept per term |
| `LinkIndicatorsCard` | separate card, URLs as plain text + Copy button, never `<a href>` |
| `ReportIncorrectModal` | radios + comment (≤ 500) + submit |

Page logic in `ResultDetailPage.jsx`:

```jsx
const { jobId } = useParams();
const { data: job, isLoading, error } = useJobPolling(jobId);

if (isLoading) return <Skeleton />;
if (error?.response?.status === 404) return <NotFoundPage />;
// 1. header + meta chips
// 2. status area while not completed (aria-live="polite")
// 3. failed → error card with "Try again"
// 4. completed → prediction card, explanation card, link card, collapsed original text
// 5. "This result is wrong" → ReportIncorrectModal
```

**Rules that must hold (from the proposal, enforce in review):**
1. Not Spam always shows disclaimer D1.
2. Link indicators sit in their own card, separate from the prediction.
3. Explanation card carries disclaimer D2.
4. Email text is rendered as text only (`className="email-text"`), no HTML injection.
5. URLs are never clickable links.

Add mock handlers for feedback and delete:

```js
http.post(`${base}/jobs/:id/feedback`, async ({ params, request }) => {
  const j = jobs[params.id];
  if (j?.feedback) return HttpResponse.json({ error: { code: 'FEEDBACK_EXISTS' } }, { status: 409 });
  const body = await request.json();
  j.feedback = { submitted: true, correctLabel: body.correctLabel, status: 'pending' };
  return HttpResponse.json({ data: { id: 'fb1', status: 'pending' } }, { status: 201 });
}),
http.delete(`${base}/jobs/:id`, ({ params }) => { delete jobs[params.id]; return new HttpResponse(null, { status: 204 }); }),
```

Also make the mock `GET /jobs/:id` return `feedback` and a sample `links` array (e.g. `http://192.168.0.5/login` with `ip_host`) when the body contains "http", so the link card can be tested. Add a retrying case (body contains `__retry__` → status `retrying`, `attempts: 2`) and a failed case (`__fail__`).

**Done when:**
- Queued → Checking → Done updates live without refresh and polling stops at the end.
- Spam, Not Spam, retrying, failed and 404 states all render.
- Report flow: submit → "Thanks — report submitted (pending review)"; reopening shows status; second submit is blocked.
- Delete record asks for confirmation, then returns to Dashboard.

---

## Step 7 — Tests for Phase 1 — Day 5

Write at least:

| Test | Type |
|---|---|
| Login validation messages | unit (RTL) |
| `ProtectedRoute` redirects when logged out | unit |
| `validateEml` / `validateCsvFile` (ready for Phase 2) | unit |
| Check Text blocks empty body | unit |
| `PredictionBadge` shows disclaimer when Not Spam | unit |
| Link card renders URLs without `<a>` | unit |
| Full path: login → check text → result → report | Playwright e2e (mock mode) |

Run: `npm run lint && npm test && npm run e2e`.

---

## Step 8 — Manual QA checklist

| # | Check | Pass |
|---|---|---|
| 1 | Logged-out visit to any private URL goes to login and returns after login | ☐ |
| 2 | Every Phase 1 screen works at 375 px, 768 px and 1280 px | ☐ |
| 3 | Keyboard-only: login, submit a check, open and close the report modal | ☐ |
| 4 | Screen reader announces status changes on the result page | ☐ |
| 5 | Sample Bengali, Hindi and English texts display with correct fonts | ☐ |
| 6 | Text containing `<script>alert(1)</script>` is displayed literally | ☐ |
| 7 | Not Spam result shows D1; link card shows D3; explanation shows D2 | ☐ |
| 8 | No console errors or warnings | ☐ |
| 9 | Lighthouse accessibility score ≥ 90 on Login and Result pages | ☐ |

---

## Definition of Done for Phase 1

- All Step 1–6 "Done when" conditions pass, QA checklist complete, tests green, lint clean.
- Each screen matches its `screen-XX` document (field names, copy, states).
- Work merged to `dev` through a pull request with a screenshot of each state.

---

## What comes next (Phase 2 preview)

| Order | Work | Spec |
|---|---|---|
| 1 | History with filters, pagination, delete | `screen-09-history.md` |
| 2 | `.eml` upload | `screen-05-upload-eml.md` |
| 3 | Bulk CSV + Batch Detail | `screen-06`, `screen-10` |
| 4 | Gmail connect and select | `screen-07-gmail.md` |
| 5 | Settings and privacy | `screen-11-settings-privacy.md` |
| 6 | Dashboard completion (stats, in-progress, health banner) | `screen-03-dashboard.md` |

In parallel, ask your backend teammate to build the real endpoints for Phase 1 in this order: `/auth/*`, `POST /jobs`, `GET /jobs/:id`, `GET /jobs`, `POST /jobs/:id/feedback`. Then switch `VITE_ENABLE_MOCKS=false` and fix any contract differences against `02-api-reference.md`.

## Common mistakes to avoid

- Building pages before the common components, which leads to duplicated styling.
- Using `dangerouslySetInnerHTML` or `<a href>` for email content or URLs.
- Showing only colour for Spam/Not Spam; always include text and an icon.
- Polling forever; always stop on `completed` or `failed` and on unmount.
- Presenting model confidence or the F1 target as a guarantee.
- Hard-coding limits (file size, row count); read them from `GET /config`.
