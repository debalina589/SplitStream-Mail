# S09 — History

**Route:** `/history` · **Access:** user · **Purpose:** find and revisit the user's private past checks.

## Header
H1 "History" · helper "Only you can see these records."

## Filters bar
| Control | Options |
|---|---|
| Search | text (subject/preview), debounce 400 ms |
| Result | All / Spam / Not Spam |
| Status | All / Done / In progress / Failed |
| Source | All / Text / .eml / CSV / Gmail |
| Language | All / English / Bengali / Hindi / Mixed |
| Date range | from – to |
| Sort | Newest (default) / Oldest |
| Reset | clears filters |
Filters are stored in the URL query string (shareable within the user's own session, bookmarkable).

## Table
| Column | Content |
|---|---|
| (checkbox) | for bulk delete |
| Subject / preview | bold subject, grey preview (1 line) |
| Source | icon + label (batch jobs show batch name link → S10) |
| Language | chip |
| Result | `PredictionBadge` (or `JobStatusPill` if not completed) |
| Links | small ⚠ icon if link warning |
| Feedback | chip if reported (Pending/Approved/Rejected) |
| Checked | relative time + tooltip with full date |
| Actions | View · Delete |

Row click → `/jobs/:id`. Mobile: card list.

## Bulk actions (when rows selected)
"Delete selected ({n})" → ConfirmDialog "Delete {n} records from your history? Your actual emails are not affected."

## Pagination
20 per page; page size selector (20/50/100).

## States
| State | UI |
|---|---|
| Loading | skeleton rows |
| No records | EmptyState "No checks yet" + CTA |
| No match for filters | EmptyState "No results match your filters" + Reset |
| Error | ErrorState Retry |

## API
`GET /jobs` with query params · `DELETE /jobs/:id` (repeat per selected id).
