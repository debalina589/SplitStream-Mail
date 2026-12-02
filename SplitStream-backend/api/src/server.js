import argon2 from 'argon2';
import { createApp } from './app.js';
import { connectDB } from './db/connect.js';
import { createIndexes } from './db/indexes.js';
import { getRabbitConnection } from './queue/connection.js';
import { startSweeper } from './queue/sweeper.js';
import { config } from './config.js';
import { logger } from './utils/logger.js';
import { User } from './db/models/user.js';
import { Model } from './db/models/model.js';
import { System } from './db/models/system.js';
import { ScalingConfig } from './db/models/scalingConfig.js';

async function ensureBootstrapData() {
  try {
    const adminExists = await User.findOne({ role: 'admin' });
    if (!adminExists) {
      logger.info('Seeding default development accounts (admin, reviewer, user)...');
      const passwordHash = await argon2.hash('Password123!', { type: argon2.argon2id });
      await User.create([
        { name: 'System Admin', email: 'admin@splitstream.local', passwordHash, role: 'admin', consentAcceptedAt: new Date() },
        { name: 'Lead Reviewer', email: 'reviewer@splitstream.local', passwordHash, role: 'reviewer', consentAcceptedAt: new Date() },
        { name: 'Alice Normal', email: 'user@splitstream.local', passwordHash, role: 'user', consentAcceptedAt: new Date() },
      ]);
      logger.info('Default accounts seeded (password: Password123!).');
    }

    const stubModel = await Model.findOne({ version: 'stub-1' });
    if (!stubModel) {
      await Model.create({
        version: 'stub-1',
        classifier: 'logistic_regression',
        status: 'active',
        classifiers: ['logistic_regression', 'naive_bayes'],
        defaultClassifier: 'logistic_regression',
        trainingSamples: { en: 1000, bn: 500, hi: 500 },
        metrics: {
          en: { precision: 0.94, recall: 0.92, f1: 0.93, accuracy: 0.93, fpr: 0.04, n: 500 },
          bn: { precision: 0.91, recall: 0.89, f1: 0.90, accuracy: 0.90, fpr: 0.06, n: 300 },
          hi: { precision: 0.90, recall: 0.88, f1: 0.89, accuracy: 0.89, fpr: 0.07, n: 300 },
          overall: { precision: 0.92, recall: 0.90, f1: 0.91, accuracy: 0.91, fpr: 0.05, n: 1100 },
        },
        evaluation: {
          passed: true,
          rules: [{ name: 'f1_above_threshold', ok: true, detail: 'F1 exceeds 0.85 on test set' }],
        },
        fixedTestSetId: 'test-v1',
      });
      logger.info('Seeded stub-1 model in registry.');
    }

    await System.findOneAndUpdate(
      { _id: 'system' },
      {
        $setOnInsert: {
          activeModel: 'stub-1',
          previousModel: null,
          'deploy.state': 'idle',
          trainingRunning: false,
        },
      },
      { upsert: true }
    );

    await ScalingConfig.findOneAndUpdate(
      { _id: 'scaling' },
      {
        $setOnInsert: {
          min: config.workerMin,
          max: config.workerMax,
          scaleUpQueueThreshold: config.scaleUpQueueThreshold,
          cooldownSeconds: config.scaleCooldownSeconds,
        },
      },
      { upsert: true }
    );
  } catch (err) {
    logger.warn({ err }, 'Could not run ensureBootstrapData.');
  }
}

async function bootstrap() {
  try {
    logger.info('Starting SplitStream Backend API...');

    // 1. Connect MongoDB
    await connectDB(config.mongoUri);
    await createIndexes();
    await ensureBootstrapData();

    // 2. Connect RabbitMQ (best effort on startup, reconnects on demand)
    try {
      await getRabbitConnection();
      startSweeper();
    } catch (qErr) {
      logger.warn('RabbitMQ broker not reachable on startup. Queue publishing will reconnect when available.');
    }

    // 3. Start Express server
    const app = createApp();
    app.listen(config.port, () => {
      logger.info(`=======================================================`);
      logger.info(` SplitStream API is running on http://localhost:${config.port}`);
      logger.info(` Environment: ${config.env}`);
      logger.info(` Health check: http://localhost:${config.port}/api/v1/health`);
      logger.info(` Default credentials: admin@splitstream.local / Password123!`);
      logger.info(`=======================================================`);
    });
  } catch (err) {
    logger.fatal({ err }, 'Failed to start API server.');
    process.exit(1);
  }
}

bootstrap();
