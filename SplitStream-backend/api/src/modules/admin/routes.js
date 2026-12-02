import { Router } from 'express';
import { z } from 'zod';
import http from 'http';
import { Job } from '../../db/models/job.js';
import { Worker } from '../../db/models/worker.js';
import { ScalingConfig } from '../../db/models/scalingConfig.js';
import { Event } from '../../db/models/event.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/roles.js';
import { validate } from '../../middleware/validate.js';
import { config } from '../../config.js';
import { AppError } from '../../utils/errors.js';

const router = Router();

router.use(requireAuth);
router.use(requireRole('admin'));

const scalingSchema = z.object({
  body: z.object({
    min: z.number().int().min(1),
    max: z.number().int().min(1).max(config.workerHardCap, `Max workers cannot exceed hard cap of ${config.workerHardCap}.`),
    scaleUpQueueThreshold: z.number().int().min(1).optional().default(20),
    cooldownSeconds: z.number().int().min(10).optional().default(60),
  }).refine((data) => data.min <= data.max, {
    message: 'Minimum workers cannot exceed maximum workers.',
    path: ['min'],
  }),
});

async function fetchRabbitQueueStats() {
  return new Promise((resolve) => {
    const auth = Buffer.from(`${config.rabbitMgmtUser}:${config.rabbitMgmtPass}`).toString('base64');
    const url = new URL(`${config.rabbitMgmtUrl.replace(/\/$/, '')}/api/queues/%2F/jobs.check`);

    const req = http.request(
      url,
      {
        method: 'GET',
        headers: { Authorization: `Basic ${auth}` },
        timeout: 2000,
      },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          if (res.statusCode === 200) {
            try {
              const data = JSON.parse(body);
              return resolve({
                waiting: data.messages_ready || 0,
                inFlight: data.messages_unacknowledged || 0,
              });
            } catch (_e) {}
          }
          resolve({ waiting: 0, inFlight: 0 });
        });
      }
    );
    req.on('error', () => resolve({ waiting: 0, inFlight: 0 }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ waiting: 0, inFlight: 0 });
    });
    req.end();
  });
}

function calculatePercentile(values, percentile) {
  if (!values || values.length === 0) return 0;
  values.sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * values.length) - 1;
  return values[Math.max(0, index)];
}

router.get('/workers', async (_req, res, next) => {
  try {
    const queueStats = await fetchRabbitQueueStats();

    const [retryingCount, deadLetterCount] = await Promise.all([
      Job.countDocuments({ status: 'retrying' }),
      Job.countDocuments({ status: 'failed' }),
    ]);

    const fifteenSecAgo = new Date(Date.now() - 15000);
    const workers = await Worker.find({ lastSeenAt: { $gte: fifteenSecAgo } }).lean();

    const scalingDoc = await ScalingConfig.findById('scaling');
    const controllerDoc = await ScalingConfig.findById('controller');

    // Metrics for last 5 minutes
    const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
    const completedRecent = await Job.find({
      status: 'completed',
      completedAt: { $gte: fiveMinsAgo },
    })
      .select('totalMs processingMs')
      .lean();

    const totalTimes = completedRecent.map((j) => j.totalMs || 0).filter((v) => v > 0);
    const procTimes = completedRecent.map((j) => j.processingMs || 0).filter((v) => v > 0);

    const p50Ms = calculatePercentile(totalTimes, 50);
    const p95Ms = calculatePercentile(totalTimes, 95);
    const processingP50Ms = calculatePercentile(procTimes, 50);
    const processingP95Ms = calculatePercentile(procTimes, 95);
    const throughputPerMin = Math.round((completedRecent.length / 5) * 10) / 10;

    res.status(200).json({
      data: {
        queue: {
          waiting: queueStats.waiting,
          inFlight: queueStats.inFlight,
          retrying: retryingCount,
          deadLettered: deadLetterCount,
        },
        workers: workers.map((w) => ({
          id: w._id,
          host: w.host,
          status: w.status,
          modelVersion: w.modelVersion,
          currentJobs: w.currentJobs,
          cpuPct: w.cpuPct,
          ramMB: w.ramMB,
          startedAt: w.startedAt ? w.startedAt.toISOString() : null,
        })),
        scaling: {
          min: scalingDoc ? scalingDoc.min : config.workerMin,
          max: scalingDoc ? scalingDoc.max : config.workerMax,
          current: controllerDoc?.current || workers.length,
          scaleUpQueueThreshold: scalingDoc ? scalingDoc.scaleUpQueueThreshold : config.scaleUpQueueThreshold,
          cooldownSeconds: scalingDoc ? scalingDoc.cooldownSeconds : config.scaleCooldownSeconds,
          lastAction: controllerDoc?.lastAction || null,
          lastActionAt: controllerDoc?.lastActionAt || null,
          hardCap: config.workerHardCap,
        },
        metrics: {
          throughputPerMin,
          p50Ms,
          p95Ms,
          processingP50Ms,
          processingP95Ms,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/scaling', validate(scalingSchema), async (req, res, next) => {
  try {
    const updated = await ScalingConfig.findOneAndUpdate(
      { _id: 'scaling' },
      {
        $set: {
          min: req.body.min,
          max: req.body.max,
          scaleUpQueueThreshold: req.body.scaleUpQueueThreshold,
          cooldownSeconds: req.body.cooldownSeconds,
          updatedBy: req.session.userId,
          updatedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await Event.create({
      type: 'scaling_updated',
      at: new Date(),
      actor: String(req.session.userId),
      details: req.body,
    });

    res.status(200).json({
      data: {
        min: updated.min,
        max: updated.max,
        scaleUpQueueThreshold: updated.scaleUpQueueThreshold,
        cooldownSeconds: updated.cooldownSeconds,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/events', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const filter = {};
    if (req.query.type) filter.type = req.query.type;

    const events = await Event.find(filter).sort({ at: -1 }).limit(limit).lean();

    res.status(200).json({
      data: events.map((e) => ({
        id: String(e._id),
        type: e.type,
        at: e.at ? e.at.toISOString() : null,
        level: e.level,
        actor: e.actor,
        workerId: e.workerId,
        jobId: e.jobId ? String(e.jobId) : null,
        version: e.version,
        details: e.details,
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
