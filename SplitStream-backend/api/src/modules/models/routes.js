import { Router } from 'express';
import { z } from 'zod';
import * as modelService from './service.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/roles.js';
import { validate } from '../../middleware/validate.js';
import { getApprovedFeedbackExport } from '../review/service.js';
import { config } from '../../config.js';
import { AppError } from '../../utils/errors.js';

const retrainSchema = z.object({
  body: z.object({
    useApprovedFeedback: z.boolean().optional().default(true),
  }),
});

export const adminModelsRouter = Router();

adminModelsRouter.use(requireAuth);
adminModelsRouter.use(requireRole('admin'));

adminModelsRouter.get('/models', async (_req, res, next) => {
  try {
    const data = await modelService.listModels();
    res.status(200).json({ data });
  } catch (err) {
    next(err);
  }
});

adminModelsRouter.post('/models/retrain', validate(retrainSchema), async (req, res, next) => {
  try {
    const result = await modelService.triggerRetrain(req.body);
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
});

adminModelsRouter.post('/models/:version/deploy', async (req, res, next) => {
  try {
    const result = await modelService.deployModel(req.params.version);
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
});

adminModelsRouter.post('/models/:version/rollback', async (req, res, next) => {
  try {
    const result = await modelService.rollbackModel(req.params.version);
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
});

adminModelsRouter.get('/models/compare', async (req, res, next) => {
  try {
    const { a, b } = req.query;
    if (!a || !b) {
      throw new AppError('VALIDATION_ERROR', 400, "Both 'a' and 'b' query parameters are required.");
    }
    const result = await modelService.compareModels(a, b);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

// Internal endpoint for ML trainer
export const internalRouter = Router();

internalRouter.get('/feedback/approved', async (req, res, next) => {
  try {
    const token = req.headers['authorization']?.replace('Bearer ', '');
    if (!token || token !== config.internalToken) {
      throw new AppError('FORBIDDEN', 403, 'Invalid internal service token.');
    }
    const items = await getApprovedFeedbackExport(req.query);
    res.setHeader('Content-Type', 'application/x-ndjson');
    for (const item of items) {
      res.write(JSON.stringify(item) + '\n');
    }
    res.end();
  } catch (err) {
    next(err);
  }
});
