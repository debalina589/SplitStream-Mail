import { AppError } from '../utils/errors.js';

export const requireRole = (...roles) => {
  return (req, _res, next) => {
    if (!req.session?.role || !roles.includes(req.session.role)) {
      return next(new AppError('FORBIDDEN', 403, 'You do not have permission to perform this action.'));
    }
    next();
  };
};
