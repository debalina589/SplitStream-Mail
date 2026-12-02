# SplitStream Privacy and Data Handling Policy

## 1. What Data is Collected
SplitStream processes user-submitted emails for spam classification and malicious link indicators.
- **Email Content:** Extracted subject, plain body text, and links. Raw .eml files and attachment contents are never stored on the server or executed.
- **Metadata:** Language detection results, submission timestamp, processing time, and model predictions.
- **Gmail Access:** When connected, SplitStream requests only the `gmail.readonly` scope. Emails are never altered, deleted, or sent.

## 2. Data Minimisation and Storage
- Extracted plain text is stored strictly to allow users to view their past history and report false predictions.
- Sensitive credentials, Google OAuth tokens, and session secrets are encrypted using AES-256-GCM.
- Logs never contain passwords, tokens, or email bodies.

## 3. Human Review and Model Improvement
- When a user submits feedback on a classification result, only the text snapshot, predicted label, and user-suggested correction are added to the review queue.
- Reviewers never see user identities.
- Only reviewer-approved feedback items are exported for model retraining.

## 4. User Rights and Deletion
Users retain full control of their data:
- **Delete Check Record:** `DELETE /api/v1/jobs/:id` removes individual check records.
- **Delete Check History:** `DELETE /api/v1/account/data` removes all submitted jobs, batches, and pending feedback.
- **Export Data:** `GET /api/v1/account/export` provides a complete export of the user's data.
- **Account Deletion:** `DELETE /api/v1/account` irrevocably deletes account profile, OAuth tokens, and history.
