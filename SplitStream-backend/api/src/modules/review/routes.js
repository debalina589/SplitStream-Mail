import { Router } from 'express';
import { z } from 'zod';
import * as reviewService from './service.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/roles.js';
import { validate } from '../../middleware/validate.js';

const decisionSchema = z.object({
  body: z.object({
    decision: z.enum(['approve', 'reject']),
    finalLabel: z.enum(['spam', 'not_spam']).optional(),
    note: z.string().max(500).optional().default(''),
  }),
});

const router = Router();

router.use(requireAuth);
router.use(requireRole('reviewer', 'admin'));

router.get('/queue', async (req, res, next) => {
  try {
    const result = await reviewService.getReviewQueue(req.query, req.session.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:feedbackId/decision', validate(decisionSchema), async (req, res, next) => {
  try {
    const result = await reviewService.decideFeedback(req.params.feedbackId, req.session.userId, req.body);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/stats', async (_req, res, next) => {
  try {
    const stats = await reviewService.getReviewStats();
    res.status(200).json({ data: stats });
  } catch (err) {
    next(err);
  }
});

export default router;
