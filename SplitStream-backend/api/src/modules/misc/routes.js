import { Router } from 'express';
import mongoose from 'mongoose';
import { config } from '../../config.js';
import { getRabbitConnection } from '../../queue/connection.js';
import { System } from '../../db/models/system.js';
import { Model } from '../../db/models/model.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/roles.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'ok' : 'down';
  let queueStatus = 'ok';
  try {
    const conn = await getRabbitConnection();
    if (!conn) queueStatus = 'down';
  } catch (_e) {
    queueStatus = 'down';
  }

  // 200 returned even if a dependency is down so the UI can render its status banner
  res.status(200).json({
    api: 'ok',
    db: dbStatus,
    queue: queueStatus,
  });
});

router.get('/health/details', requireAuth, requireRole('admin'), async (_req, res) => {
  const system = await System.findById('system').lean();
  res.status(200).json({
    api: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    nodeVersion: process.version,
    activeModel: system?.activeModel || 'stub-1',
    deployState: system?.deploy?.state || 'idle',
    memoryUsageMB: Math.round(process.memoryUsage().rss / (1024 * 1024)),
  });
});

router.get('/config', async (_req, res) => {
  const system = await System.findById('system').lean();
  const activeVersion = system?.activeModel || 'stub-1';
  const model = await Model.findOne({ version: activeVersion }).lean();

  res.status(200).json({
    data: {
      maxEmlMB: config.maxEmlMB,
      maxCsvMB: config.maxCsvMB,
      maxCsvRows: config.maxCsvRows,
      maxBodyChars: config.maxBodyChars,
      supportedLanguages: ['en', 'bn', 'hi'],
      classifiers: model?.classifiers || ['logistic_regression', 'naive_bayes'],
      defaultClassifier: model?.defaultClassifier || 'logistic_regression',
      workerHardCap: config.workerHardCap,
    },
  });
});

export default router;
