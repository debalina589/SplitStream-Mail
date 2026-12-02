# Core Module 01 — Auth, Sessions and Security

## 1. Purpose
Authenticate users, keep each user's records private, enforce roles, and apply baseline web security to the whole API.

## 2. Responsibilities / Non-goals
**Does:** register, login, logout, session, CSRF, roles, rate limiting, security headers, password rules, central error handling.
**Does not:** third-party login (Gmail OAuth is a separate read-only connection, module 04).

## 3. Interfaces
`POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `GET /auth/me` · `GET /auth/csrf` (API reference §4). Password change is in module 13.
Middleware exported: `requireAuth`, `requireRole(...roles)`, `csrfProtection`, `rateLimiters.{login,register,api,upload}`, `validate(schema)`, `errorHandler`.

## 4. Data
`users`: `{_id, name, email (unique, lowercase), passwordHash, role, consentAcceptedAt, createdAt, lastLoginAt, failedLogins, lockedUntil, disabled}`; `sessions` (connect-mongo with TTL).

## 5. Implementation notes

### 5.1 App bootstrap order (`app.js`)
```js
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"] } } }));
app.use(pinoHttp({ redact: ['req.headers.cookie', 'req.headers.authorization'] }));
app.use(express.json({ limit: '200kb' }));    // 50,000 Bengali/Hindi chars can be ~150 KB in UTF-8
app.use(cookieParser());
app.use(session({
  name: 'sid', secret: cfg.sessionSecret, resave: false, saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: cfg.mongoUri, ttl: 8 * 3600 }),
  cookie: { httpOnly: true, secure: cfg.isProd, sameSite: 'lax', maxAge: 8 * 3600 * 1000 },
}));
app.use('/api/v1', csrfProtection, routes);
app.use(notFound); app.use(errorHandler);
```

### 5.2 Registration
- Zod: name 2–80, valid email, password ≥ 10 with upper, lower and digit; consent flag required.
- Lowercase and trim email; unique index; `409 EMAIL_TAKEN`.
- Hash with argon2id; never log or store the plain password.
- Role is always `user`. `reviewer`/`admin` come only from a seed script. Pick input fields explicitly (mass-assignment protection).
- Call `req.session.regenerate()` after success (prevents session fixation), store `{userId, role}`.

### 5.3 Login and lockout
- Same message for unknown email and wrong password: `INVALID_CREDENTIALS`.
- Lock for 15 minutes after 5 failures (`429 RATE_LIMITED` + `Retry-After`); reset on success.
- Run a dummy argon2 verify when the user is not found (timing parity).
- Rate limit login: 10 per 15 minutes per IP.

### 5.4 CSRF
Double-submit token via `csrf-csrf`; `GET /auth/csrf` returns the token; every `POST/PUT/PATCH/DELETE` needs `X-CSRF-Token`. Only the Gmail OAuth callback (a GET protected by `state`) is exempt.

### 5.5 Authorisation helpers
```js
export const requireAuth = (req, _res, next) =>
  req.session?.userId ? next() : next(new AppError('UNAUTHENTICATED', 401, 'Please log in.'));
export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.session.role) ? next() : next(new AppError('FORBIDDEN', 403, 'Not allowed.'));
```
Ownership pattern for every user-owned resource:
```js
const job = await Job.findOne({ _id: id, userId: req.session.userId });
if (!job) throw new AppError('NOT_FOUND', 404, 'Not found.');   // same answer for missing and not-owned
```

### 5.6 Rate limits (initial values; tune after load tests)
| Scope | Limit |
|---|---|
| Login | 10 / 15 min / IP |
| Register | 5 / hour / IP |
| General API | 300 / 15 min / user |
| Uploads (`/jobs/eml`, `/batches`) | 20 / 15 min / user |
| Gmail calls | 60 / 15 min / user |

### 5.7 Error handler
Maps `AppError`, Zod errors (`VALIDATION_ERROR` + `details[{field,issue}]`), Mongoose cast errors (404), multer limit errors (`FILE_TOO_LARGE`), everything else (`INTERNAL_ERROR`; log with a request ID and return only that reference). No stack traces in production.

### 5.8 Seeding privileged users
`node scripts/seed-users.js` creates `admin`, `reviewer` and two normal users for development, passwords from env. No default passwords in any shared environment.

## 6. Edge cases
Session store down → `503` (never a silent anonymous session). Disabled user → `401` even with an old session. For sensitive admin routes re-read the role from the DB. Duplicate emails differing by case/whitespace. Very long or Unicode names.

## 7. Security checklist
Helmet, HttpOnly/Secure/SameSite cookies, CSRF, rate limits, argon2id, session regeneration, no sensitive logging, generic errors, 404 for not-owned, input size limits, `npm audit` in CI, pinned dependencies.

## 8. Tests
| Test | Expected |
|---|---|
| Register valid / duplicate / weak password | 201 / 409 / 400 |
| Five wrong passwords | lockout 429 |
| Mutating call without CSRF header | 403 `CSRF_INVALID` |
| User A requests B's job | 404 |
| Normal user calls an admin route | 403 |
| Register with `role:"admin"` in body | role stays `user` |
| Cookie flags | HttpOnly, SameSite=Lax (Secure in prod) |
| Production error response | no stack trace |

## 9. Done checklist
- [ ] All auth endpoints match the API reference
- [ ] Lockout, CSRF and rate limits work
- [ ] Ownership helper used by every user-owned query
- [ ] Seed script for the three roles
- [ ] Security tests pass in CI
