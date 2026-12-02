import { Router } from 'express';
import * as jobController from './controller.js';
import { createJobSchema, listJobsSchema } from './schema.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { uploadEml } from '../../middleware/upload.js';
import { rateLimiters } from '../../middleware/rateLimit.js';

const router = Router();

router.use(requireAuth);

router.post('/', rateLimiters.api, validate(createJobSchema), jobController.createJob);
router.post('/eml', rateLimiters.upload, uploadEml, jobController.createEmlJob);
router.get('/:id', rateLimiters.api, jobController.getJob);
router.get('/', rateLimiters.api, validate(listJobsSchema), jobController.listJobs);
router.delete('/:id', rateLimiters.api, jobController.deleteJob);

export default router;
