# S02 — Register

**Route:** `/register` · **Access:** public · **Purpose:** create an account for private history.

## Content
| Element | Type | Details |
|---|---|---|
| Heading | H1 | "Create your account" |
| Name | input | required, 2–80 chars |
| Email | input | required, valid email |
| Password | input | required; strength meter; rules list below |
| Confirm password | input | must match |
| Consent checkbox | checkbox | "I understand my submitted emails are stored in my private history and I can delete them at any time." (required) |
| Create account | primary button | full width |
| Link | text link | "Already have an account? Log in" |

**Password rules (live checklist):** ≥ 10 characters · upper and lower case · at least one digit.

## Validation messages
- Name: "Enter your name."
- Email: "Enter a valid email address."
- Password: "Password doesn't meet the rules."
- Confirm: "Passwords don't match."
- Consent: "Please accept to continue."

## States
| State | UI |
|---|---|
| Submitting | button spinner |
| 409 `EMAIL_TAKEN` | field error on email: "An account with this email already exists." + link to Log in |
| 400 | map `details[].field` to inline errors |
| Success | auto-login → `/` with toast "Welcome, {name}!" |

## API
`POST /auth/register`.

## Notes
Do not display or log the password. Do not offer "remember me" in v1.
