# Core Module 04 — Gmail Integration (Read-Only)

## 1. Purpose
Let a user connect a Gmail account with permission, list messages, and submit selected messages for checking. Read-only, always.

## 2. Responsibilities / Non-goals
**Does:** OAuth2 consent flow, encrypted token storage, message listing, message fetch for checking, disconnect and revocation, handling of rate limits and revoked access.
**Does not:** delete, send, label, modify or move email; open links; download attachment content.

## 3. Interfaces
`GET /gmail/connect` · `GET /gmail/callback` · `GET /gmail/status` · `GET /gmail/messages` · `POST /gmail/check` · `DELETE /gmail/connection` (API reference §7).

## 4. Google setup (start in week 1)
1. Create a Google Cloud project and enable the **Gmail API**.
2. Configure the OAuth consent screen: app name, support email, scope `https://www.googleapis.com/auth/gmail.readonly` only.
3. Use **Testing** mode and add the team and demo accounts as test users (no verification needed; testing-mode tokens may expire after about 7 days, so reconnect before the demo). Public use may need Google verification; list it as a limitation.
4. Create a Web OAuth client; register the redirect URI from `GOOGLE_REDIRECT_URI`.
5. Put client ID and secret in `.env`.

## 5. Data
`gmail_connections`: `{userId (unique), googleEmail, scope, accessTokenEnc, refreshTokenEnc, expiresAt, status:"active"|"revoked", connectedAt, lastUsedAt}`. Tokens are encrypted, never returned to the frontend, never logged.

## 6. Implementation notes

### 6.1 Connect flow
```
GET /gmail/connect (auth)
  → create random state + PKCE verifier, store in session for 10 minutes
  → return { authUrl } (access_type=offline, prompt=consent, scope=gmail.readonly, state)
Browser → Google → GET /gmail/callback?code&state
  → verify state against the session; exchange code; read the profile email
  → encrypt and upsert tokens
  → redirect to APP_ORIGIN/check/gmail?connected=1   (or ?error=access_denied)
```

### 6.2 Token encryption (`crypto.js`)
AES-256-GCM, random 12-byte IV per value, stored as `keyId.iv.tag.ciphertext` (base64). Key from `TOKEN_ENC_KEY`; the key ID prefix allows rotation.

### 6.3 Listing
`users.messages.list` (`maxResults ≤ 25`, `pageToken`, `q`), then `users.messages.get` with `format=metadata` for `From`, `Subject`, `Date` and `snippet`. Return `{messageId, from, subject, snippet, date}` and `nextCursor = nextPageToken`. Cache nothing sensitive.

### 6.4 Checking selected messages
`POST /gmail/check {messageIds}` (1–25 unique string IDs):
1. For each ID fetch the full message; extract subject, plain text (HTML → text), URLs; attachments by name only.
2. Create a batch `source:"gmail"` with one job per message (`gmailMessageId` stored).
3. Publish as in module 03; return `202 {batchId}`.
Only extracted text is stored (needed for history, review and results); document this in the privacy notes.

### 6.5 Errors from Google
`invalid_grant` or revoked access: set the connection `status:"revoked"` and return `423 GMAIL_REVOKED`. Rate limit (`429`, `rateLimitExceeded`): exponential backoff up to 3 tries, then `429 RATE_LIMITED` with `Retry-After`. Limit concurrent `get` calls to 10. Timeouts on every Google call.

### 6.6 Disconnect
`DELETE /gmail/connection`: call Google's revoke endpoint (best effort), delete the connection document. Existing job records remain until the user deletes them.

### 6.7 Read-only enforcement
- Request only the readonly scope; a unit test asserts the scope list.
- CI check: grep must find no `.modify(`, `.send(`, `.trash(`, `.delete(` or label calls on the Gmail client.

## 7. Errors
`GMAIL_NOT_CONNECTED` (409), `GMAIL_REVOKED` (423), `RATE_LIMITED` (429), `VALIDATION_ERROR` (too many IDs), `NOT_FOUND`.

## 8. Security and privacy
Encrypted tokens, `state` + PKCE, exact redirect URI, rate limit, minimum data stored, no message content or tokens in logs, callback requires a logged-in session, disconnect revokes at Google.

## 9. Tests
| Test | Expected |
|---|---|
| Callback with wrong `state` | rejected |
| Stored tokens | ciphertext only |
| Requested scopes | only `gmail.readonly` |
| Mock Google `invalid_grant` | 423 and status `revoked` |
| 26 message IDs | 400 |
| Mock rate limit | 429 with `Retry-After` |
| Disconnect | connection removed, jobs remain |
| CI grep | no write calls |
Use a mocked Gmail client for unit tests and one manual run with a real test account.

## 10. Done checklist
- [ ] Google project and test users ready (early)
- [ ] Encrypted tokens, refresh and revoke handling
- [ ] List and check flows create `gmail` batches
- [ ] Read-only guard in CI
