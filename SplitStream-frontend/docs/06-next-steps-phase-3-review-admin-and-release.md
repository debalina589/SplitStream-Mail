# SplitStream Mail — Phase 3: Review, Admin, Hardening and Release

Prerequisite: Phase 2 is done (`05-next-steps-phase-2-input-methods-and-history.md`): all four input paths, history, batches, Gmail, settings and dashboard work.

**Goal of Phase 3:** finish the reviewer and admin screens, harden the app, and prepare the final demonstration.

| Order | Work | Spec | Est. |
|---|---|---|---|
| 1 | Role setup and test users | `01-frontend-build-guide.md` §5 | 0.5 day |
| 2 | Feedback Review (S12) | `screen-12-feedback-review.md` | 2 days |
| 3 | Model Versions (S13) | `screen-13-model-versions.md` | 2.5 days |
| 4 | Workers and Scaling (S14) | `screen-14-workers-scaling.md` | 2.5 days |
| 5 | Error pages and boundaries (S15) | `screen-15-error-pages.md` | 1 day |
| 6 | i18n (English, Bengali, Hindi UI) | build guide §3 | 1.5 days |
| 7 | Accessibility and performance audit | build guide §11 | 1.5 days |
| 8 | Full e2e suite and evaluation support | build guide §13 | 2 days |
| 9 | Production build, Docker, demo script, handover | setup guide §12 | 1.5 days |

Commit after each step; one branch per screen.

---

## Step 1 — Roles and test users

The app has three roles: `user`, `reviewer`, `admin`. Before building role screens:

1. Mock mode: extend the login handler so the email prefix chooses the role:
   - `admin@…` → admin, `reviewer@…` → reviewer, anything else → user.
2. Real backend: ask the backend teammate to seed three accounts (one per role) plus a second normal user for cross-user access tests.
3. Make sure `Sidebar` shows *Review* for reviewer and admin, and *Models* and *Workers* only for admin.
4. Add a `useRole()` helper: `const { isAdmin, isReviewer } = useRole();`. Use it for UI only; the server enforces permissions.

**Done when:** logging in with each role shows the correct menu, and visiting a forbidden URL shows the 403 page.

---

## Step 2 — Feedback Review (S12)

### 2.1 API module `api/review.js`
```js
export const getReviewQueue = (p) => api.get('/review/queue', { params: p }).then((r) => r.data);
export const getReviewStats = () => api.get('/review/stats').then((r) => r.data.data);
export const decide = (id, body) => api.post(`/review/${id}/decision`, body).then((r) => r.data.data);
```

### 2.2 Page structure
- **Header:** stat tiles (Pending, Approved, Rejected, Approved by language en/bn/hi) and the privacy notice from the screen doc.
- **Filters:** Status (Pending default), Language, Predicted label.
- **Master–detail layout:** left list of items, right detail panel. On mobile the detail opens as a full-screen view with a Back button.
- **Detail panel fields:** escaped text (`lang` attribute set to the item language), model prediction and probability, user suggestion and comment, top influential features, link summary, **Final label** radios (preset to the user's suggestion), reviewer note, buttons Approve, Reject, Skip.

### 2.3 Behaviours
| Behaviour | Implementation |
|---|---|
| Keyboard shortcuts | `A` approve, `R` reject, `J`/`K` next/previous. Ignore shortcuts while typing in the note field. Show a small "Shortcuts" help popover. |
| After a decision | Mutation → invalidate `['review','queue']` and stats → auto-select the next item. Toast text from the screen doc. |
| Own feedback | If `item.submittedBy === me.id`, disable Approve/Reject and show "You can't review your own report." (server must also enforce). |
| Conflict | On HTTP 409 show "Already reviewed by someone else" and refresh the list. |
| Imbalance hint | If approved-by-language counts differ strongly, show an informational note (no blocking). |
| Privacy | Never log item text; no copy-all button; show the privacy notice permanently. |

### 2.4 Mock data
Seed 25 feedback items in `mocks/data.js` across languages and both disagreement directions. Add one item where `submittedBy` equals the mock user to test the self-review block, and make one decision call return 409.

**Done when:** a reviewer can clear the queue using only the keyboard; decisions update stats instantly; an empty queue, loading and error states render; a normal user visiting `/review` sees 403.

---

## Step 3 — Model Versions (S13)

### 3.1 API module `api/models.js`
`listModels`, `retrain({useApprovedFeedback})`, `deployModel(version)`, `rollbackModel(version)`, `compareModels(a,b)`.

### 3.2 Page sections
1. **Header and retrain button** with confirmation dialog stating the count of approved corrections and that the candidate is **not** used until deployed.
2. **Active model card** with version, classifier, training date, per-language sample counts, "Roll back to previous" (dialog names the version that will return).
3. **Versions table:** Version, Classifier, Status badge, Trained at, F1 per language, Actions (Details, Compare, Deploy).
4. **Evaluation drawer:** per language Precision, Recall, F1, Accuracy, False-positive rate and **sample count n**, taken from the fixed test set.
5. **Compare view:** pick two versions, side-by-side metrics with ↑/↓ deltas and a grouped bar chart (Recharts) per language. This is also where Naive Bayes vs Logistic Regression is compared.
6. **Deploy flow:** confirm → progress panel Draining → Switching → Done, polled every 2 s from `GET /admin/models` while `deployState` is not `idle`.

### 3.3 Honest-reporting rules (from the proposal)
- Show the sample count next to every metric. If `n` is below a configured minimum show "Small sample — treat with caution."
- Draw the F1 ≥ 0.90 target as a reference line labelled "Project target, not a guarantee". Metrics under target are shown in amber, never hidden.
- Never write "accurate" or "reliable" in headings; use "measured".
- Deploy button is enabled only for a Candidate whose evaluation passed. On `EVALUATION_NOT_PASSED` show "This candidate did not pass evaluation and can't be deployed."
- While a deploy is running, disable all other model actions.

### 3.4 Charts
```jsx
<BarChart data={rows}>
  <XAxis dataKey="language" /><YAxis domain={[0, 1]} />
  <Tooltip /><Legend />
  <ReferenceLine y={0.9} strokeDasharray="4 4" label="Target 0.90" />
  <Bar dataKey="v2" /><Bar dataKey="v3" />
</BarChart>
```
Add a data table alternative for each chart (screen-reader access).

**Done when:** retrain creates a candidate, deploy shows the three phases, rollback works, compare shows deltas, below-target metrics are visibly flagged, and a non-admin sees 403.

---

## Step 4 — Workers and Scaling (S14)

### 4.1 API module `api/workers.js`
`getWorkers()`, `updateScaling(body)`, `getEvents({limit,type})`.

### 4.2 Page sections
1. **Queue tiles:** Waiting, In flight, Retrying, Failed/dead-lettered, with a tooltip explaining a queue.
2. **Performance tiles:** throughput per minute, median latency, p95 latency, plus the note about workers on one laptop sharing CPU and RAM.
3. **Workers table:** ID, host, status (Busy/Idle/Stopping), model version, current jobs, CPU %, RAM MB, start time. Highlight a version mismatch in amber.
4. **Charts:** queue length and worker count over the last 30 minutes. Keep a rolling array in state, appending each 5-second poll (max 360 points); optionally persist in `sessionStorage` inside `try/catch`.
5. **Scaling configuration form** (React Hook Form + Zod):
```js
z.object({
  min: z.number().int().min(1),
  max: z.number().int().min(1),
  scaleUpQueueThreshold: z.number().int().min(1),
  cooldownSeconds: z.number().int().min(10),
}).refine((v) => v.min <= v.max, { path: ['max'], message: 'Max must be at least min.' })
 .refine((v) => v.max <= hardCap, { path: ['max'], message: `Maximum allowed is ${hardCap}.` });
```
   Hard cap comes from `/config`.
6. **Events log:** latest 50, filter by type (`scale_up`, `scale_down`, `worker_failed`, `job_retried`, `job_failed`).

### 4.3 Behaviours
- Poll every 5 s with a pause toggle and "Last updated" time; stop polling when the tab is hidden (`document.visibilityState`).
- Queue unavailable: red banner "Queue unavailable. New checks are paused."
- Empty workers list: "No workers running."
- Saving settings shows success inline; the server may clamp values, so display the returned values.

### 4.4 Mock behaviour for demos and tests
Build a small simulator in `mocks/handlers.js`: workers count follows queue length (above threshold add one worker, after cooldown remove one idle worker), and a special URL switch `?simulate=failure` marks a worker failed, produces a `worker_failed` then `job_retried` event, and shows a job with `attempts: 2`. This lets you demonstrate the proposal's worker-failure recovery without the backend.

**Done when:** tiles, table, charts and events update every 5 s; invalid configuration is blocked with clear messages; the failure simulation shows the full event sequence; non-admin sees 403.

---

## Step 5 — Error pages and boundaries (S15)

1. Implement `NotFoundPage`, `ForbiddenPage`, `ServiceUnavailablePage`, `SessionExpiredPage` and `ErrorBoundary` exactly as in `screen-15-error-pages.md`.
2. Wrap each route group in an `ErrorBoundary` with a "Reload" button; log only the error name and a reference ID, never email content.
3. Central handling in `api/client.js`: 401 → session expired flow, 403 → forbidden, 404 on owned resources → the same generic 404 copy (never reveal existence), 503 → show service banner.
4. Add an `OfflineBanner` using `online`/`offline` window events.

**Done when:** each variant can be triggered from the mock (add a dev-only `/dev/errors` page), and no stack trace is ever displayed.

---

## Step 6 — Internationalisation (UI language)

Scope: interface text in English, Bengali and Hindi. Email content and model output are not translated.

1. Move all hard-coded strings into `src/i18n/locales/{en,bn,hi}.json` using namespaced keys (`login.title`, `result.disclaimer.notSpam`, …). Use ESLint rule or a quick grep to find remaining literals.
2. Use `useTranslation()` and `t('key', { count })` for plurals and counters.
3. The three standard disclaimers (D1–D4 in `screen-00`) must be translated by a fluent speaker and reviewed; do not rely on machine translation alone for safety text.
4. Language switcher in the Topbar and in Settings → Display; persist the choice; set `<html lang>` on change:
```js
i18n.on('languageChanged', (lng) => { document.documentElement.lang = lng; });
```
5. Dates and numbers with `Intl.DateTimeFormat` and `Intl.NumberFormat` using the active locale.
6. Check layout with the longest strings (Bengali and Hindi are often longer) at 375 px.

**Done when:** switching language updates every screen with no missing-key warnings in the console and no layout breakage.

---

## Step 7 — Accessibility and performance audit

### 7.1 Accessibility (WCAG 2.1 AA)
| Check | How |
|---|---|
| Automated | Lighthouse and axe DevTools on every screen; aim for zero serious issues |
| Keyboard | Complete each main flow without a mouse; focus is visible and logical; dialogs trap focus and return it |
| Screen reader | Test one flow with NVDA (Windows) or VoiceOver; check live regions for job status |
| Contrast | ≥ 4.5:1 for text, including amber and red badges in light and dark themes |
| Non-colour cues | Spam/Not Spam, severities and statuses have text and icon |
| Language attributes | Email text blocks have correct `lang` (`en`, `bn`, `hi`) |
| Motion | Respect `prefers-reduced-motion` for spinners and transitions |
| Zoom | Usable at 200% and with text spacing increased |

### 7.2 Performance
- Route-level code splitting: `const ModelVersionsPage = lazy(() => import('../pages/admin/ModelVersionsPage'))` with `Suspense` and a Spinner fallback. Load Recharts only in admin and result pages.
- Check bundle size: `npm run build` then inspect (`npx vite-bundle-visualizer`, needs network).
- Large tables (2,000+ rows): paginate on the server; do not render all rows.
- Avoid unnecessary polling: stop on terminal states, on unmount, and when the tab is hidden.
- Targets (proposed, measure and report): Lighthouse performance ≥ 85 on Login and History; first load under about 250 KB gzip JS for the public routes.

### 7.3 Security review (frontend)
- Search the codebase for `dangerouslySetInnerHTML`, `innerHTML`, `eval` (should be zero).
- Confirm no tokens in `localStorage`; only theme and language preferences are stored there.
- Confirm URLs from emails are never `<a href>` and that clipboard copy is the only interaction.
- Confirm no email content reaches `console.*`, error reports or analytics.
- Run `npm audit` and record findings and fixes.
- Check response headers set by the server/Nginx: `Content-Security-Policy` (no inline scripts), `X-Content-Type-Options`, `Referrer-Policy`.

**Done when:** an audit table (issue, severity, status) is saved in the repo as `docs/audit.md`, with every high issue fixed.

---

## Step 8 — Full e2e suite and evaluation support

### 8.1 Playwright suites (run in mock mode and again against the real backend)
| Suite | Scenarios |
|---|---|
| Auth | register, login, logout, session expiry redirect, role menus |
| Single check | text, .eml, each with spam and not-spam sample; Bengali and Hindi samples |
| Bulk | valid CSV progress to completion, invalid CSV rejected, export download |
| Gmail | connect, select, check, revoked, rate limit, disconnect |
| Feedback loop | user reports → reviewer approves → admin trains candidate → deploys → rollback |
| Access control | user A cannot open user B's job or batch; normal user blocked from review/admin |
| Failure handling | queue down banner, retrying and failed jobs, offline mode |
| Scaling demo | simulated queue growth and worker failure shown on S14 |

### 8.2 Usability test (proposal target: five users)
- Prepare 5 tasks: check a pasted email, upload an .eml, find a past result, report a wrong result, disconnect Gmail.
- Recruit five people who haven't seen the app; do not help them; record completion, time and confusion points.
- Save results in `docs/usability.md` (task, success, time, issues, fix). Fix the top three issues and retest.

### 8.3 Evidence for the testing report
Capture and store in `docs/evidence/`: screenshots of every screen and state, e2e reports (`playwright-report`), Lighthouse reports, the audit table and the usability table. Report measured values honestly, including anything below target.

**Done when:** all suites pass twice in a row and the evidence folder is complete.

---

## Step 9 — Release, demo and handover

### 9.1 Production build
```bash
npm run lint && npm test && npm run build
npm run preview   # check the built app locally
```
Set `VITE_ENABLE_MOCKS=false` for any non-demo build. Confirm no mock code ships by checking that `mockServiceWorker.js` is not served in production (remove from `public/` in the production image or guard with env).

### 9.2 Docker Compose (if resources allow)
Services: `frontend` (Nginx image from setup guide §12), `backend`, `mongo`, `rabbitmq`, `worker` (scalable). Frontend depends on backend; Nginx proxies `/api/`. Use `docker compose up --scale worker=2` for the multi-worker demonstration.

### 9.3 Demo script (suggested 12 minutes)
| Min | Scene | Shows |
|---|---|---|
| 0–1 | Problem and architecture | proposal figure |
| 1–3 | Login, text check in English, Bengali, Hindi | prediction, explanation, separate link card, disclaimers |
| 3–4 | .eml upload | file safety notes |
| 4–6 | Bulk CSV of 200 emails with one worker, then two or more workers | live progress, throughput difference reported honestly |
| 6–7 | Kill a worker during processing | retry, attempts indicator, no lost jobs |
| 7–8 | Gmail connect and check three emails | read-only scope |
| 8–10 | Report wrong result → reviewer approves → admin trains and evaluates candidate → deploy and rollback | controlled retraining with fixed test set |
| 10–11 | Admin scaling page | bounded auto-scaling and event log |
| 11–12 | Limits and future work | small datasets, shared failure points, no guarantees |

Prepare: seeded accounts, sample files (`.eml`, CSV, Bengali and Hindi texts), a backup recorded video, and a checklist to start every service. Rehearse twice, including a failure fallback.

### 9.4 Handover documents (deliverables from the proposal)
- `README.md`: purpose, requirements, install, run, test, build, environment variables, folder map.
- This documentation set (build guide, API reference, screen docs, phase guides).
- Setup guide with versions recorded (Node, npm, package versions from `package-lock.json`).
- Test and evidence folder, known limitations list, and acknowledgements for libraries and datasets.
- Tag the release: `git tag v1.0.0`.

---

## Definition of Done for Phase 3 (and the frontend)

- Reviewer and admin screens work against the real backend; role and ownership checks verified.
- Every screen matches its screen document, in English, Bengali and Hindi UI.
- Accessibility and security audits completed; high issues fixed.
- All e2e suites pass; five-user usability test complete.
- Demo rehearsed; README and handover documents ready; release tagged.

## Final acceptance checklist (maps to the proposal's evaluation table)

| Proposal parameter | Frontend evidence |
|---|---|
| Functional correctness | e2e results for every input path, history, explanations, links, feedback |
| Performance and accuracy | S13 metrics displayed per language with sample sizes and target line |
| Efficiency and response time | S14 throughput and latency; one vs multiple workers demo |
| Usability | five-user test results |
| Security and reliability | access-control tests, invalid-file tests, crash and retry demo, audit table |
| Model updates and scaling | reviewed feedback → candidate → evaluate → deploy → rollback; scaling bounds and events |
| Baseline comparison | S13 compare view (Naive Bayes vs Logistic Regression), S14 fixed vs adjusted workers, reported without assuming gains |

## Common mistakes to avoid
- Treating UI role checks as security; the server must enforce every role and ownership rule.
- Showing metrics without sample counts or hiding results below target.
- Machine-translating safety disclaimers without review.
- Leaving mock code, test accounts or console logging enabled in the final build.
- Polling in hidden tabs or after navigating away.
- Leaving the demo dependent on one unrehearsed live step; always keep a recorded fallback.
