# S04 — Check Text

**Route:** `/check/text` · **Access:** user · **Purpose:** check one email by entering its subject and body.

## Layout
Single column form (max 800 px) with a right-hand tips panel on desktop.

## Content
| Element | Type | Details |
|---|---|---|
| Heading | H1 | "Check an email" |
| Subject | input | label "Subject (optional)", max 300 chars |
| Body | textarea | label "Email body", 10 rows, auto-grow, required; character counter "0 / 50,000"; supports Bengali/Hindi Unicode (`lang` auto, no forced direction) |
| Classifier | select (advanced, collapsed "Advanced options") | "Logistic Regression (recommended)" / "Naive Bayes"; helper: "Both are trained models; results can differ." |
| Clear | secondary button | resets form with confirm if text > 200 chars |
| Check email | primary button | disabled when body empty |
| Sample | text link | "Try a sample" → fills a harmless demo email (en); optional bn/hi samples |

**Tips panel:** "Paste the full text for best results." · "English, Bengali and Hindi are supported." · "We don't open links or run attachments." · D4 disclaimer.

## Validation
- Body empty → "Enter the email body."
- Body > 50,000 chars → "Too long. Maximum 50,000 characters."
- Subject > 300 → "Subject is too long."

## Flow
1. Submit → `POST /jobs` (disable button, show spinner).
2. On `202` → navigate to `/jobs/:id` (S08) which shows live status.
3. On `503 QUEUE_UNAVAILABLE` → alert: "The checking service is busy or unavailable. Your email was not submitted. Please try again shortly." (form values kept).
4. On `400` → inline errors.

## States
Default · Submitting · Error alert · Offline (button disabled with tooltip).

## Privacy line (under button)
"This text is saved to your private history. You can delete it anytime."
