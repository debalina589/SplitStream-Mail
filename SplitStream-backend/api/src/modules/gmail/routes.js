import { Router } from 'express';
import * as gmailController from './controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { rateLimiters } from '../../middleware/rateLimit.js';

const router = Router();

// OAuth callback does not require JSON CSRF or session guard on entry
router.get('/callback', gmailController.callback);

router.use(requireAuth);

router.get('/connect', rateLimiters.gmail, gmailController.connect);
router.get('/status', rateLimiters.gmail, gmailController.getStatus);
router.get('/messages', rateLimiters.gmail, gmailController.listMessages);
router.post('/check', rateLimiters.gmail, gmailController.checkMessages);
router.delete('/connection', rateLimiters.gmail, gmailController.disconnect);

export default router;
