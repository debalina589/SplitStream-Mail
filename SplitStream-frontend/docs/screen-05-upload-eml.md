# S05 — Upload .eml

**Route:** `/check/eml` · **Access:** user · **Purpose:** check a saved email file.

## Content
| Element | Type | Details |
|---|---|---|
| Heading | H1 | "Upload an email file (.eml)" |
| Dropzone | FileDropzone | "Drag a .eml file here or browse"; accept `.eml`; max 5 MB; single file |
| File chip | after selection | filename, size, remove (×) |
| How to get a .eml | collapsible help | brief steps: "In most mail apps: open the message → Save as / Download message (.eml)." |
| Check file | primary button | disabled until a valid file is chosen |

**Safety notes (always visible):**
- "The file is read as text. HTML and attachments are not executed or opened."
- "Only .eml files up to 5 MB are supported."

## Client validation
| Case | Message |
|---|---|
| Wrong extension | "Only .eml files are supported." |
| Size > 5 MB | "File is too large (max 5 MB)." |
| Empty file | "This file is empty." |
| Multiple files | "Upload one file at a time. Use Bulk CSV for many." (link to S06) |

## Flow
`POST /jobs/eml` (multipart, upload progress bar) → `202` → navigate to `/jobs/:id`.

## Error mapping
| API code | UI |
|---|---|
| `UNSUPPORTED_FILE` | "This file couldn't be read as an email." |
| `FILE_TOO_LARGE` | size message above |
| `QUEUE_UNAVAILABLE` | service unavailable alert, file kept selected |
| network failure | "Upload failed. Retry." button |

## Result note
S08 shows the parsed subject and detected language as read from the file.
