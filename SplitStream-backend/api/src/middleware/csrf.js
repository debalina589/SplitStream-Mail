import { doubleCsrf } from 'csrf-csrf';
import { config } from '../config.js';

export const {
  invalidCsrfTokenError,
  generateToken,
  validateRequest,
  doubleCsrfProtection,
} = doubleCsrf({
  getSecret: () => config.csrfSecret,
  cookieName: 'x-csrf-token',
  cookieOptions: {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    path: '/',
  },
  size: 32,
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
  getTokenFromRequest: (req) => req.headers['x-csrf-token'],
});

export const csrfProtection = (req, res, next) => {
  // Exclude Gmail callback route from CSRF check (OAuth browser redirect)
  if (req.path === '/api/v1/gmail/callback' || req.path === '/gmail/callback') {
    return next();
  }
  // Exclude internal routes with internal token
  if (req.path.startsWith('/internal/') || req.path.startsWith('/api/v1/internal/')) {
    return next();
  }
  return doubleCsrfProtection(req, res, next);
};
