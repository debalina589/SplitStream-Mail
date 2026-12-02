import pino from 'pino';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => ({ level: label }),
  },
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'password',
      'passwordHash',
      'body.password',
      'body.currentPassword',
      'body.newPassword',
      'token',
      'accessToken',
      'refreshToken',
      'accessTokenEnc',
      'refreshTokenEnc',
      'emailContent',
      'body.body',
      'job.body'
    ],
    censor: '[REDACTED]'
  }
});
