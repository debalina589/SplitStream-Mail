import mongoose from 'mongoose';
import argon2 from 'argon2';
import { User } from '../src/db/models/user.js';
import { Model } from '../src/db/models/model.js';
import { System } from '../src/db/models/system.js';
import { ScalingConfig } from '../src/db/models/scalingConfig.js';
import { config } from '../src/config.js';
import { logger } from '../src/utils/logger.js';

async function seed() {
  await mongoose.connect(config.mongoUri);
  logger.info('Connected to MongoDB for seeding.');

  const defaultPassword = process.env.SEED_PASSWORD || 'Password123!';
  const passwordHash = await argon2.hash(defaultPassword, { type: argon2.argon2id });

  const users = [
    { name: 'System Admin', email: 'admin@splitstream.local', role: 'admin' },
    { name: 'Lead Reviewer', email: 'reviewer@splitstream.local', role: 'reviewer' },
    { name: 'Alice Normal', email: 'user@splitstream.local', role: 'user' },
    { name: 'Bob Normal', email: 'bob@splitstream.local', role: 'user' },
  ];

  for (const u of users) {
    const existing = await User.findOne({ email: u.email });
    if (!existing) {
      await User.create({
        ...u,
        passwordHash,
        consentAcceptedAt: new Date(),
      });
      logger.info(`Seeded user: ${u.email} (${u.role})`);
    } else {
      logger.info(`User already exists: ${u.email}`);
    }
  }

  // Seed stub-1 model in registry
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

  // Seed system document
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

  // Seed scaling configuration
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

  logger.info('Seeding complete.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  logger.error({ err }, 'Seeding failed.');
  process.exit(1);
});
