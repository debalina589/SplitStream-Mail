import { ZodError } from 'zod';
import multer from 'multer';
import mongoose from 'mongoose';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { config } from '../config.js';

export function notFound(req, res, next) {
  next(new AppError('NOT_FOUND', 404, `Route ${req.method} ${req.originalUrl} not found.`));
}

export function errorHandler(err, req, res, _next) {
  // AppError
  if (err instanceof AppError) {
    const response = {
      error: {
        code: err.code,
        message: err.message,
      }
    };
    if (err.details) response.error.details = err.details;
    return res.status(err.statusCode).json(response);
  }

  // Zod validation error
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      field: e.path.join('.'),
      issue: e.message,
    }));
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input data.',
        details,
      }
    });
  }

  // Multer errors
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: {
          code: 'FILE_TOO_LARGE',
          message: 'Uploaded file exceeds allowed size limit.',
        }
      });
    }
    return res.status(400).json({
      error: {
        code: 'UNSUPPORTED_FILE',
        message: err.message,
      }
    });
  }

  // Mongoose CastError (invalid ObjectId) -> 404
  if (err instanceof mongoose.Error.CastError) {
    return res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Resource not found.',
      }
    });
  }

  // CSRF Error
  if (err.code === 'EBADCSRFTOKEN' || err.message?.includes('CSRF')) {
    return res.status(403).json({
      error: {
        code: 'CSRF_INVALID',
        message: 'Invalid or missing CSRF token.',
      }
    });
  }

  // Generic / Internal error
  logger.error({ err, path: req.path, method: req.method }, 'Unhandled server error.');
  const status = err.status || 500;
  const isDev = !config.isProd;

  return res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: isDev ? err.message : 'An internal server error occurred.',
      ...(isDev && err.stack ? { stack: err.stack } : {})
    }
  });
}
