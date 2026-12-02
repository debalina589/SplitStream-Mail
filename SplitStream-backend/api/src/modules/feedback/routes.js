import { Router } from 'express';
import { z } from 'zod';
import * as feedbackService from './service.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { rateLimiters } from '../../middleware/rateLimit.js';

const feedbackSchema = z.object({
  body: z.object({
    correctLabel: z.enum(['spam', 'not_spam']),
    comment: z.string().max(500, 'Comment cannot exceed 500 characters.').optional().default(''),
  }),
});

const router = Router();

router.post('/jobs/:id/feedback', requireAuth, rateLimiters.api, validate(feedbackSchema), async (req, res, next) => {
  try {
    const result = await feedbackService.submitFeedback({
      jobId: req.params.id,
      userId: req.session.userId,
      correctLabel: req.body.correctLabel,
      comment: req.body.comment,
    });
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

export default router;
