import { AppError } from '../utils/errors.js';

export const requireAuth = (req, _res, next) => {
  if (req.session && req.session.userId) {
    return next();
  }
  return next(new AppError('UNAUTHENTICATED', 401, 'Please log in to continue.'));
};
