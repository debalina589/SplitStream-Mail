import { Router } from 'express';
import * as batchController from './controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { uploadCsv } from '../../middleware/upload.js';
import { rateLimiters } from '../../middleware/rateLimit.js';

const router = Router();

router.get('/template', batchController.getTemplate);

router.use(requireAuth);

router.post('/', rateLimiters.upload, uploadCsv, batchController.createBatch);
router.get('/:id', rateLimiters.api, batchController.getBatch);
router.get('/:id/jobs', rateLimiters.api, batchController.listBatchJobs);
router.get('/:id/export', rateLimiters.api, batchController.exportBatch);
router.post('/:id/retry-failed', rateLimiters.api, batchController.retryFailed);

export default router;
