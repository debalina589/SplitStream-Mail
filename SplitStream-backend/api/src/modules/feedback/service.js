import { Job } from '../../db/models/job.js';
import { Feedback } from '../../db/models/feedback.js';
import { AppError } from '../../utils/errors.js';

export async function submitFeedback({ jobId, userId, correctLabel, comment }) {
  const job = await Job.findOne({ _id: jobId, userId });
  if (!job) {
    throw new AppError('NOT_FOUND', 404, 'Job not found.');
  }

  if (job.status !== 'completed' || !job.result) {
    throw new AppError('FEEDBACK_NOT_ALLOWED', 422, 'Feedback can only be submitted for completed jobs.');
  }

  const existing = await Feedback.findOne({ jobId: job._id });
  if (existing) {
    throw new AppError('FEEDBACK_EXISTS', 409, 'Feedback has already been submitted for this job.');
  }

  if (correctLabel === job.result.label) {
    throw new AppError('VALIDATION_ERROR', 400, 'Suggested label must be different from the predicted label.');
  }

  // Daily limit: 20 per day
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const countToday = await Feedback.countDocuments({ userId, createdAt: { $gte: oneDayAgo } });
  if (countToday >= 20) {
    throw new AppError('RATE_LIMITED', 429, 'Daily feedback submission limit reached (20 per day).');
  }

  const feedback = await Feedback.create({
    jobId: job._id,
    userId,
    predictedLabel: job.result.label,
    suggestedLabel: correctLabel,
    comment: comment || '',
    language: job.language,
    textHash: job.textHash,
    textSnapshot: job.body,
    status: 'pending',
  });

  job.feedback = {
    id: feedback._id,
    status: 'pending',
  };
  await job.save();

  return {
    id: String(feedback._id),
    status: 'pending',
  };
}
