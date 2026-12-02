import { Router } from 'express';
import * as authController from './controller.js';
import { registerSchema, loginSchema } from './schema.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import { rateLimiters } from '../../middleware/rateLimit.js';

const router = Router();

router.post('/register', rateLimiters.register, validate(registerSchema), authController.register);
router.post('/login', rateLimiters.login, validate(loginSchema), authController.login);
router.post('/logout', requireAuth, authController.logout);
router.get('/me', requireAuth, authController.getMe);
router.get('/csrf', authController.getCsrfToken);

export default router;
