# Screen Documentation — Index and Shared Layout

Each screen has its own file. Fields, states, copy, validation and API calls are listed per screen.

| ID | Screen | Route | Access | File |
|---|---|---|---|---|
| S01 | Login | `/login` | public | screen-01-login.md |
| S02 | Register | `/register` | public | screen-02-register.md |
| S03 | Dashboard | `/` | user | screen-03-dashboard.md |
| S04 | Check Text | `/check/text` | user | screen-04-check-text.md |
| S05 | Upload .eml | `/check/eml` | user | screen-05-upload-eml.md |
| S06 | Bulk CSV | `/check/bulk` | user | screen-06-bulk-csv.md |
| S07 | Gmail Connect & Select | `/check/gmail` | user | screen-07-gmail.md |
| S08 | Result Detail | `/jobs/:jobId` | owner | screen-08-result-detail.md |
| S09 | History | `/history` | user | screen-09-history.md |
| S10 | Batch Detail | `/batches/:batchId` | owner | screen-10-batch-detail.md |
| S11 | Settings & Privacy | `/settings` | user | screen-11-settings-privacy.md |
| S12 | Feedback Review | `/review` | reviewer/admin | screen-12-feedback-review.md |
| S13 | Model Versions | `/admin/models` | admin | screen-13-model-versions.md |
| S14 | Workers & Scaling | `/admin/workers` | admin | screen-14-workers-scaling.md |
| S15 | Not Found / Forbidden / Error | `*` | all | screen-15-error-pages.md |

## Shared layout (AppShell) — all authenticated screens

**Topbar:** logo "SplitStream Mail" · page title · system status dot (from `/health`: green OK, amber degraded "Queue unavailable — new checks paused") · user menu (name, role badge, Settings, Log out).

**Sidebar (user):** Dashboard · Check Email (sub: Text, .eml, Bulk CSV, Gmail) · History · Settings.
**Extra for reviewer:** Review Feedback. **Extra for admin:** Model Versions, Workers & Scaling.
Mobile: sidebar collapses into a drawer opened by a hamburger.

**Footer line (global):** "Predictions can be wrong. Not Spam is not proof of safety. SplitStream Mail never deletes, sends or changes your email."

**Global behaviours:** toast for success/error; 401 → login; offline banner "You're offline — reconnect to check emails"; session expiry modal.

## Shared status copy

| Status | Label | Colour | Helper text |
|---|---|---|---|
| queued | Queued | grey | "Waiting for a worker" |
| processing | Checking | blue (spinner) | "A worker is checking this email" |
| retrying | Retrying (n of 3) | amber | "Interrupted — trying again" |
| completed | Done | green | — |
| failed | Failed | red | "Could not be checked after 3 attempts" |

## Shared disclaimers (exact copy)

- D1: "Not Spam is a prediction, not proof of safety."
- D2: "Highlighted words show what influenced the model. They are not the true reason an email is malicious."
- D3: "Link checks are indicators only. Links were not opened."
- D4: "Prediction quality may differ by language (English, Bengali, Hindi)."
