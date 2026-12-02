# S01 — Login

**Route:** `/login` · **Access:** public (redirect to `/` if already logged in) · **Purpose:** authenticate to reach private history.

## Layout
Centered card (max 420 px) on plain background. Left/top: logo + tagline "Check emails for spam, with explanations."

## Content
| Element | Type | Details |
|---|---|---|
| Heading | H1 | "Log in" |
| Email | input (email) | label "Email", autocomplete `username`, required |
| Password | input (password) | label "Password", show/hide toggle, autocomplete `current-password`, required |
| Log in | primary button | full width; loading spinner; disabled while submitting |
| Link | text link | "Create an account" → `/register` |
| Privacy note | small text | "Each user can see only their own records." |

## Validation
- Email: required, valid format → "Enter a valid email address."
- Password: required → "Enter your password."

## States
| State | UI |
|---|---|
| Default | empty form |
| Submitting | button spinner, inputs disabled |
| Invalid credentials (401 `INVALID_CREDENTIALS`) | inline alert: "Email or password is incorrect." (do not reveal which) |
| Rate limited (429) | alert: "Too many attempts. Try again in {Retry-After} seconds." |
| Network/500 | alert: "Something went wrong. Please try again." |
| Session expired redirect | info banner: "Your session expired. Please log in again." |

## API
`POST /auth/login` → on success store user, navigate to `?next` param or `/`. Fetch CSRF via `GET /auth/csrf` before first mutation.

## Accessibility
Autofocus email; errors linked by `aria-describedby`; Enter submits; alert has `role="alert"`.
