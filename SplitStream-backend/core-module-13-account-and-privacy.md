# Core Module 13 — Account and Privacy

## 1. Purpose
Give users control over their data and account, and implement the proposal's privacy and ethics commitments.

## 2. Responsibilities / Non-goals
**Does:** profile update, password change, data export, delete history, delete account, retention, data minimisation, privacy documentation.
**Does not:** authentication flow (module 01) or the Gmail connection flow (module 04, though account deletion calls its disconnect).

## 3. Interfaces
`PUT /account/password` · `GET /account/export` · `DELETE /account/data` · `DELETE /account` (API reference §11). Recommended additions used by the frontend Settings screen: `PUT /account/profile {name}` → `200 {data: User}` and `GET /account/summary` (counts of jobs and feedback, Gmail status).

## 4. Implementation notes

### 4.1 Change password
Require `currentPassword`; same strength rules as registration; argon2id; invalidate all **other** sessions for the user (delete from the session store by `session.userId`) and regenerate the current one. Rate limit 5 per hour.

### 4.2 Profile
Only `name` (2–80 chars) is editable. Email change is out of scope; document that.

### 4.3 Export (`GET /account/export`)
JSON (or ZIP with JSON and CSV) of the user's own data: profile without hash, jobs (subject, body, source, language, result, timestamps), batches, feedback submitted, Gmail status (no tokens). Stream it, cap the size, send `Content-Disposition: attachment`, audit-log the export (no content).

### 4.4 Delete check history (`DELETE /account/data`)
Body `{confirm:"DELETE"}` (also enforced on the server). Deletes the user's `jobs` and `batches`. Feedback:
| Feedback state | Action |
|---|---|
| pending | delete |
| rejected | delete |
| approved | already used in a deployed model → remove `userId` and the text snapshot unless the registration consent covers keeping the text for training; document the decision in the privacy notes |
Returns `204`. Does not touch the Gmail connection or the account.

### 4.5 Delete account (`DELETE /account`)
Require `password`. Ordered, idempotent steps: disconnect Gmail (revoke, then delete tokens) → delete history (4.4) → delete sessions → delete user → destroy the current session. The last remaining admin cannot delete themselves (`409`).

### 4.6 Retention
`JOB_RETENTION_DAYS` (default none = until the user deletes). If set, a nightly task deletes expired jobs. State the actual period in the UI copy (the frontend has a placeholder) and in the report.

### 4.7 Data minimisation rules
- Store extracted text only; never raw `.eml` files or attachment content.
- Gmail: only selected messages' extracted text; tokens encrypted.
- No email text in logs, events or error reports.
- Reviewer access is minimal and audited (module 09).
- Backups follow the same deletion policy or are short-lived; document this.

### 4.8 Privacy documentation (`docs/privacy.md`)
What is collected, why, where stored, who can access (the user; reviewers only for reported items), retention, deletion, Gmail permission (read-only, revocable), how approved corrections are used for model improvement, contact.

## 5. Errors
`INVALID_CREDENTIALS` (wrong current password), `VALIDATION_ERROR`, `409` (last admin), `RATE_LIMITED`.

## 6. Tests
| Test | Expected |
|---|---|
| Change password with wrong current | rejected |
| After a change, other sessions | invalid |
| Export | only own records; no hash or tokens |
| Delete history | jobs and batches gone, account remains |
| Delete account | user, jobs, batches, Gmail tokens, sessions gone |
| Delete account with wrong password | rejected |
| Last admin deletes self | 409 |
| Approved feedback after account deletion | no `userId` remains |
| Retention task | removes only expired jobs |

## 7. Done checklist
- [ ] All account endpoints plus recommended additions
- [ ] Deletion complete and ordered (Gmail revoke first)
- [ ] Retention decided, implemented and documented
- [ ] `docs/privacy.md` written
