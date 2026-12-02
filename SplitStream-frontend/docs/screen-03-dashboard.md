# S03 — Dashboard

**Route:** `/` · **Access:** user · **Purpose:** hub to start a check and see recent activity.

## Sections (top to bottom)

### 1. Greeting
"Hello, {name}" + subline "What would you like to check today?"

### 2. Quick-start cards (4 in a grid)
| Card | Icon | Text | Target |
|---|---|---|---|
| Paste text | ✎ | "Type or paste a subject and body" | `/check/text` |
| Upload .eml | 📎 | "Check a saved email file" | `/check/eml` |
| Bulk CSV | ▦ | "Check many emails at once" | `/check/bulk` |
| Gmail | ✉ | "Pick emails from your Gmail (read-only)" — shows "Connected as x@gmail.com" or "Not connected" | `/check/gmail` |

### 3. Your activity summary (last 30 days)
Four stat tiles: Total checked · Spam · Not Spam · Failed. Source: aggregate computed client-side from `GET /jobs?pageSize=...` or a `meta.summary` field. Small note: "Counts are predictions, not confirmed labels."

### 4. In-progress jobs (only if any)
List of jobs/batches with status `queued/processing/retrying`, each with `JobStatusPill`, progress bar for batches, link to detail. Auto-refresh every 3 s.

### 5. Recent checks (latest 5)
Columns: Subject/preview · Source icon · Language · Result badge · Time · "View". Footer link "See all history" → `/history`.

### 6. Info strip
"SplitStream Mail never deletes, sends or changes your emails."

## States
| State | UI |
|---|---|
| New user, no jobs | EmptyState: "No checks yet" + button "Check your first email" → `/check/text` |
| Loading | skeleton tiles + skeleton rows |
| API error | ErrorState with Retry |
| System degraded (`/health` queue down) | amber banner; quick-start cards remain but submission screens show disabled state |

## API
`GET /jobs?page=1&pageSize=5` · `GET /jobs?status=queued,processing,retrying` · `GET /gmail/status` · `GET /health`.
