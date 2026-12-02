import { Lock } from '../db/models/lock.js';
import { Job } from '../db/models/job.js';
import { Event } from '../db/models/event.js';
import { publishJob } from './publisher.js';
import { getConfirmChannel } from './connection.js';
import { logger } from '../utils/logger.js';
import { config } from '../config.js';

let sweeperInterval = null;

async function acquireLock(owner, lockDurationMs = 25000) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + lockDurationMs);
  try {
    const lock = await Lock.findOneAndUpdate(
      {
        _id: 'sweeper',
        $or: [{ expiresAt: { $lt: now } }, { owner }],
      },
      { $set: { owner, expiresAt } },
      { upsert: true, new: true }
    );
    return !!lock;
  } catch (_e) {
    return false;
  }
}

export async function runSweeperPass(ownerId = 'api-sweeper') {
  const acquired = await acquireLock(ownerId);
  if (!acquired) return;

  const now = new Date();

  // 1. Unpublished jobs: publishState === 'pending' AND createdAt < now - 30s
  try {
    const thirtySecAgo = new Date(now.getTime() - 30000);
    const pendingJobs = await Job.find({
      publishState: 'pending',
      createdAt: { $lt: thirtySecAgo },
    }).limit(50);

    for (const job of pendingJobs) {
      try {
        await publishJob(job._id);
        job.publishState = 'published';
        job.publishedAt = new Date();
        await job.save();
        logger.info({ jobId: job._id }, 'Sweeper republished pending job.');
      } catch (err) {
        logger.warn({ err, jobId: job._id }, 'Sweeper failed to publish pending job.');
      }
    }
  } catch (err) {
    logger.error({ err }, 'Error in sweeper publishing pending jobs.');
  }

  // 2. Expired leases: status === 'processing' AND leaseExpiresAt < now
  try {
    const expiredJobs = await Job.find({
      status: 'processing',
      leaseExpiresAt: { $lt: now },
    }).limit(50);

    for (const job of expiredJobs) {
      if (job.attempts < config.maxAttempts) {
        job.status = 'retrying';
        await job.save();

        // Publish to jobs.retry queue with TTL
        try {
          const ch = await getConfirmChannel();
          ch.sendToQueue('jobs.retry', Buffer.from(JSON.stringify({ jobId: String(job._id), v: 1 })), {
            persistent: true,
            contentType: 'application/json',
          });
          await ch.waitForConfirms();
        } catch (_pubErr) {
          // ignore
        }

        await Event.create({
          type: 'sweeper_recovered',
          at: new Date(),
          level: 'warn',
          actor: 'system',
          jobId: job._id,
          details: { reason: 'lease_expired', attempts: job.attempts },
        });
        logger.warn({ jobId: job._id }, 'Sweeper recovered expired processing job to retrying.');
      } else {
        job.status = 'failed';
        job.completedAt = new Date();
        job.error = {
          code: 'PROCESSING_FAILED',
          message: 'Job exceeded maximum processing attempts after lease expired.',
        };
        await job.save();

        await Event.create({
          type: 'job_failed',
          at: new Date(),
          level: 'error',
          actor: 'system',
          jobId: job._id,
          details: { reason: 'lease_expired_max_attempts', attempts: job.attempts },
        });
        logger.error({ jobId: job._id }, 'Sweeper marked expired job as failed (max attempts).');
      }
    }
  } catch (err) {
    logger.error({ err }, 'Error in sweeper expired lease recovery.');
  }
}

export function startSweeper(intervalMs = 30000) {
  if (sweeperInterval) return;
  sweeperInterval = setInterval(() => {
    runSweeperPass().catch((err) => logger.error({ err }, 'Sweeper run failed.'));
  }, intervalMs);
  logger.info('Sweeper background task started (30s interval).');
}

export function stopSweeper() {
  if (sweeperInterval) {
    clearInterval(sweeperInterval);
    sweeperInterval = null;
  }
}
