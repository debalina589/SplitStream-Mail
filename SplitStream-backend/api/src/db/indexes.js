import { Job } from './models/job.js';
import { Batch } from './models/batch.js';
import { Feedback } from './models/feedback.js';
import { Model } from './models/model.js';
import { Event } from './models/event.js';
import { Worker } from './models/worker.js';
import { Lock } from './models/lock.js';
import { User } from './models/user.js';
import { logger } from '../utils/logger.js';

export async function createIndexes() {
  try {
    // User indexes
    await User.createIndexes();

    // Job indexes
    await Job.collection.createIndex({ userId: 1, createdAt: -1 });
    await Job.collection.createIndex({ userId: 1, status: 1, createdAt: -1 });
    await Job.collection.createIndex({ batchId: 1, status: 1 });
    await Job.collection.createIndex({ batchId: 1, rowIndex: 1 });
    await Job.collection.createIndex({ status: 1, leaseExpiresAt: 1 });
    await Job.collection.createIndex({ publishState: 1, createdAt: 1 });
    await Job.collection.createIndex({ status: 1, completedAt: -1 });
    await Job.collection.createIndex(
      { userId: 1, idempotencyKey: 1 },
      { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
    );

    // Batch indexes
    await Batch.collection.createIndex({ userId: 1, createdAt: -1 });

    // Feedback indexes
    await Feedback.collection.createIndex({ jobId: 1 }, { unique: true });
    await Feedback.collection.createIndex({ status: 1, createdAt: 1 });
    await Feedback.collection.createIndex({ userId: 1, createdAt: -1 });
    await Feedback.collection.createIndex({ textHash: 1 });

    // Model indexes
    await Model.collection.createIndex({ version: 1 }, { unique: true });
    await Model.collection.createIndex({ status: 1 });

    // Event, Worker, Lock indexes
    await Event.createIndexes();
    await Worker.createIndexes();
    await Lock.createIndexes();

    logger.info('Database indexes created successfully.');
  } catch (err) {
    logger.warn({ err }, 'Note: Some indexes could not be ensured or already exist.');
  }
}
