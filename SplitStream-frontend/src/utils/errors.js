const MESSAGES = {
  INVALID_CREDENTIALS: 'Email or password is incorrect.',
  EMAIL_TAKEN: 'An account with this email already exists.',
  UNSUPPORTED_FILE: "This file couldn't be read as an email.",
  FILE_TOO_LARGE: 'File is too large.',
  QUEUE_UNAVAILABLE:
    'The checking service is unavailable. Your email was not submitted. Please try again shortly.',
  RATE_LIMITED: 'Too many requests. Please wait and try again.',
  FEEDBACK_EXISTS: 'You already reported this result.',
};

export const friendlyError = (err) =>
  MESSAGES[err?.response?.data?.error?.code] || 'Something went wrong. Please try again.';

