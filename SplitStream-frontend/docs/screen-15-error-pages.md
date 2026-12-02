# S15 — Not Found, Forbidden and Error Pages

**Route:** `*` and error boundaries · **Access:** all

## Variants
| Variant | Trigger | Heading | Message | Actions |
|---|---|---|---|---|
| 404 Not found | unknown route; job/batch not found or not owned | "We couldn't find that page" | "It may have been deleted, or it isn't in your account." | "Go to Dashboard" · "View history" |
| 403 Forbidden | role insufficient | "You don't have access" | "This area is for reviewers or admins." | "Go to Dashboard" |
| 401 Session expired | API 401 | "Please log in again" | "Your session has ended." | "Log in" (keeps `next`) |
| 500 / crash (ErrorBoundary) | unhandled error | "Something went wrong" | "Please refresh. If it continues, try again later." | "Reload" · "Go to Dashboard" |
| 503 Service unavailable | `/health` degraded | "Checking is temporarily unavailable" | "Your history is still available. New checks are paused." | "View history" · "Retry" |
| Offline | `navigator.onLine` false | banner | "You're offline." | auto-hide when back |

## Rules
- Never reveal whether another user's record exists (use the same 404 copy).
- Do not display stack traces or raw error bodies; show an optional short "Reference ID" if the API returns one.
- Page remains inside AppShell when authenticated; standalone centered layout otherwise.
