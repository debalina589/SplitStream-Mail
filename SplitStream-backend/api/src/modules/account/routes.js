import { Router } from 'express';
import { z } from 'zod';
import argon2 from 'argon2';
import mongoose from 'mongoose';
import { User } from '../../db/models/user.js';
import { Job } from '../../db/models/job.js';
import { Batch } from '../../db/models/batch.js';
import { Feedback } from '../../db/models/feedback.js';
import { GmailConnection } from '../../db/models/gmailConnection.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { disconnectGmail } from '../gmail/service.js';
import { formatUserResponse } from '../auth/service.js';
import { AppError } from '../../utils/errors.js';

const router = Router();

router.use(requireAuth);

const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z
      .string()
      .min(10, 'New password must be at least 10 characters long.')
      .regex(/[A-Z]/, 'New password must contain at least one uppercase letter.')
      .regex(/[a-z]/, 'New password must contain at least one lowercase letter.')
      .regex(/[0-9]/, 'New password must contain at least one digit.'),
  }),
});

const profileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80, 'Name cannot exceed 80 characters.'),
  }),
});

router.put('/password', validate(changePasswordSchema), async (req, res, next) => {
  try {
    const user = await User.findById(req.session.userId).select('+passwordHash');
    if (!user) throw new AppError('UNAUTHENTICATED', 401, 'User not found.');

    const valid = await argon2.verify(user.passwordHash, req.body.currentPassword);
    if (!valid) {
      throw new AppError('INVALID_CREDENTIALS', 401, 'Current password is incorrect.');
    }

    user.passwordHash = await argon2.hash(req.body.newPassword, { type: argon2.argon2id });
    await user.save();

    // Regenerate session to invalidate other sessions
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user._id;
      req.session.role = user.role;
      res.status(200).json({ data: { message: 'Password changed successfully.' } });
    });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', validate(profileSchema), async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.session.userId,
      { $set: { name: req.body.name } },
      { new: true }
    );
    const formatted = await formatUserResponse(user);
    res.status(200).json({ data: formatted });
  } catch (err) {
    next(err);
  }
});

router.get('/summary', async (req, res, next) => {
  try {
    const userId = req.session.userId;
    const [jobCount, feedbackCount, gmailConn] = await Promise.all([
      Job.countDocuments({ userId }),
      Feedback.countDocuments({ userId }),
      GmailConnection.findOne({ userId, status: 'active' }),
    ]);

    res.status(200).json({
      data: {
        jobsChecked: jobCount,
        feedbackSubmitted: feedbackCount,
        gmailConnected: !!gmailConn,
        gmailAddress: gmailConn ? gmailConn.googleEmail : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/export', async (req, res, next) => {
  try {
    const userId = req.session.userId;
    const [user, jobs, batches, feedback, gmail] = await Promise.all([
      User.findById(userId).lean(),
      Job.find({ userId }).select('-claimToken -workerId -__v').lean(),
      Batch.find({ userId }).select('-__v').lean(),
      Feedback.find({ userId }).select('-__v').lean(),
      GmailConnection.findOne({ userId }).select('googleEmail scope status connectedAt lastUsedAt').lean(),
    ]);

    const exportData = {
      exportedAt: new Date().toISOString(),
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
      gmail: gmail || null,
      jobs,
      batches,
      feedback,
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="splitstream-data-export.json"');
    res.status(200).send(JSON.stringify(exportData, null, 2));
  } catch (err) {
    next(err);
  }
});

router.delete('/data', async (req, res, next) => {
  try {
    if (req.body?.confirm !== 'DELETE') {
      throw new AppError('VALIDATION_ERROR', 400, "Body must contain { confirm: 'DELETE' }.");
    }
    const userId = req.session.userId;

    // Delete jobs and batches
    await Promise.all([
      Job.deleteMany({ userId }),
      Batch.deleteMany({ userId }),
      Feedback.deleteMany({ userId, status: { $in: ['pending', 'rejected'] } }),
    ]);

    // Anonymize approved feedback: remove userId and textSnapshot
    await Feedback.updateMany(
      { userId, status: 'approved' },
      { $set: { userId: null, textSnapshot: '[ANONYMIZED_UPON_USER_DATA_DELETION]' } }
    );

    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.delete('/', async (req, res, next) => {
  try {
    const { password } = req.body;
    if (!password) {
      throw new AppError('VALIDATION_ERROR', 400, 'Password is required to delete account.');
    }
    const userId = req.session.userId;
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) throw new AppError('UNAUTHENTICATED', 401, 'User not found.');

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      throw new AppError('INVALID_CREDENTIALS', 401, 'Incorrect password.');
    }

    // Check last admin
    if (user.role === 'admin') {
      const adminCount = await User.countDocuments({ role: 'admin', disabled: false });
      if (adminCount <= 1) {
        throw new AppError('CONFLICT', 409, 'Cannot delete the only remaining admin account.');
      }
    }

    // 1. Disconnect Gmail
    await disconnectGmail(userId);

    // 2. Delete history
    await Promise.all([
      Job.deleteMany({ userId }),
      Batch.deleteMany({ userId }),
      Feedback.deleteMany({ userId, status: { $in: ['pending', 'rejected'] } }),
      Feedback.updateMany(
        { userId, status: 'approved' },
        { $set: { userId: null, textSnapshot: '[ANONYMIZED_UPON_ACCOUNT_DELETION]' } }
      ),
    ]);

    // 3. Delete user
    await User.deleteOne({ _id: userId });

    // 4. Destroy session
    req.session.destroy(() => {
      res.clearCookie('sid');
      res.status(204).end();
    });
  } catch (err) {
    next(err);
  }
});

export default router;
