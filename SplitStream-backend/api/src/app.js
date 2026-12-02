import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import cookieParser from 'cookie-parser';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { config } from './config.js';
import { logger } from './utils/logger.js';
import { csrfProtection } from './middleware/csrf.js';
import { notFound, errorHandler } from './middleware/error.js';

import authRoutes from './modules/auth/routes.js';
import jobRoutes from './modules/jobs/routes.js';
import batchRoutes from './modules/batches/routes.js';
import gmailRoutes from './modules/gmail/routes.js';
import feedbackRoutes from './modules/feedback/routes.js';
import reviewRoutes from './modules/review/routes.js';
import { adminModelsRouter, internalRouter } from './modules/models/routes.js';
import adminRoutes from './modules/admin/routes.js';
import accountRoutes from './modules/account/routes.js';
import miscRoutes from './modules/misc/routes.js';

export function createApp(customSessionStore = null) {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
        },
      },
    })
  );

  app.use(
    pinoHttp({
      logger,
      autoLogging: config.env !== 'test',
      redact: ['req.headers.cookie', 'req.headers.authorization'],
    })
  );

  app.use(express.json({ limit: '200kb' }));
  app.use(express.urlencoded({ extended: true, limit: '200kb' }));
  app.use(cookieParser());

  // Session configuration
  const sessionStore =
    customSessionStore ||
    MongoStore.create(
      mongoose.connection.readyState === 1
        ? { client: mongoose.connection.getClient(), ttl: 8 * 3600 }
        : { mongoUrl: config.mongoUri, ttl: 8 * 3600 }
    );

  app.use(
    session({
      name: 'sid',
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: sessionStore,
      cookie: {
        httpOnly: true,
        secure: config.isProd,
        sameSite: 'lax',
        maxAge: 8 * 3600 * 1000,
      },
    })
  );

  // Mount API v1 router
  const apiRouter = express.Router();

  // Public / unauthenticated routes
  apiRouter.use(miscRoutes);

  // Internal routes (protected by internal token)
  apiRouter.use('/internal', internalRouter);

  // Mutating routes require CSRF protection
  apiRouter.use(csrfProtection);

  // Application routes
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/jobs', jobRoutes);
  apiRouter.use('/batches', batchRoutes);
  apiRouter.use('/gmail', gmailRoutes);
  apiRouter.use('/', feedbackRoutes);
  apiRouter.use('/review', reviewRoutes);
  apiRouter.use('/admin', adminModelsRouter);
  apiRouter.use('/admin', adminRoutes);
  apiRouter.use('/account', accountRoutes);

  app.use('/api/v1', apiRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
