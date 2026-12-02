import rateLimit from 'express-rate-limit';

const keyGenerator = (req) => {
  return req.session?.userId ? String(req.session.userId) : req.ip;
};

export const rateLimiters = {
  login: rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Please try again later.' } },
    standardHeaders: true,
    legacyHeaders: false,
  }),
  register: rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 5,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many registration attempts from this IP.' } },
    standardHeaders: true,
    legacyHeaders: false,
  }),
  api: rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    keyGenerator,
    message: { error: { code: 'RATE_LIMITED', message: 'Rate limit exceeded. Please slow down.' } },
    standardHeaders: true,
    legacyHeaders: false,
  }),
  upload: rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    keyGenerator,
    message: { error: { code: 'RATE_LIMITED', message: 'Upload rate limit exceeded.' } },
    standardHeaders: true,
    legacyHeaders: false,
  }),
  gmail: rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    keyGenerator,
    message: { error: { code: 'RATE_LIMITED', message: 'Gmail API rate limit exceeded.' } },
    standardHeaders: true,
    legacyHeaders: false,
  }),
};
