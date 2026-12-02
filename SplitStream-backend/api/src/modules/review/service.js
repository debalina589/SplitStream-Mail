import { Feedback } from '../../db/models/feedback.js';
import { Job } from '../../db/models/job.js';
import { Event } from '../../db/models/event.js';
import { makePreview } from '../jobs/service.js';
import { AppError } from '../../utils/errors.js';

export async function getReviewQueue(query, reviewerId) {
  const filter = {};
  filter.status = query.status || 'pending';
  if (query.language) filter.language = query.language;
  if (query.predictedLabel) filter.predictedLabel = query.predictedLabel;

  const page = Number(query.page) || 1;
  const pageSize = Number(query.pageSize) || 20;
  const skip = (page - 1) * pageSize;

  const [total, items] = await Promise.all([
    Feedback.countDocuments(filter),
    Feedback.find(filter).sort({ createdAt: 1 }).skip(skip).limit(pageSize).lean(),
  ]);

  // Batch load job info for preview
  const jobIds = items.map((i) => i.jobId);
  const jobs = await Job.find({ _id: { $in: jobIds } }).lean();
  const jobMap = new Map(jobs.map((j) => [String(j._id), j]));

  const data = items.map((fb) => {
    const job = jobMap.get(String(fb.jobId)) || {};
    return {
      id: String(fb._id),
      jobId: String(fb.jobId),
      language: fb.language,
      predictedLabel: fb.predictedLabel,
      suggestedLabel: fb.suggestedLabel,
      probability: job.result ? job.result.probability : 0.5,
      textPreview: makePreview(fb.textSnapshot, 150),
      comment: fb.comment || '',
      createdAt: fb.createdAt.toISOString(),
    };
  });

  // Audit event
  await Event.create({
    type: 'review_view',
    at: new Date(),
    actor: String(reviewerId),
    details: { count: data.length },
  });

  return {
    data,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize) || 1,
    },
  };
}

export async function decideFeedback(feedbackId, reviewerId, { decision, finalLabel, note }) {
  const fb = await Feedback.findById(feedbackId);
  if (!fb) throw new AppError('NOT_FOUND', 404, 'Feedback item not found.');

  // Block self-review
  if (String(fb.userId) === String(reviewerId)) {
    throw new AppError('FORBIDDEN', 403, 'Reviewers cannot review feedback submitted by themselves.');
  }

  if (fb.status !== 'pending') {
    throw new AppError('ALREADY_REVIEWED', 409, 'This feedback item has already been reviewed.');
  }

  if (decision === 'approve' && !finalLabel) {
    throw new AppError('VALIDATION_ERROR', 400, 'finalLabel is required when approving feedback.');
  }

  fb.status = decision === 'approve' ? 'approved' : 'rejected';
  fb.finalLabel = decision === 'approve' ? finalLabel : null;
  fb.reviewerId = reviewerId;
  fb.reviewNote = note || '';
  fb.reviewedAt = new Date();
  await fb.save();

  // Update summary on job
  await Job.updateOne({ _id: fb.jobId }, { $set: { 'feedback.status': fb.status } });

  await Event.create({
    type: 'feedback_reviewed',
    at: new Date(),
    actor: String(reviewerId),
    details: { feedbackId: String(fb._id), decision, finalLabel: fb.finalLabel },
  });

  return {
    id: String(fb._id),
    status: fb.status,
    finalLabel: fb.finalLabel,
  };
}

export async function getReviewStats() {
  const [pending, approved, rejected, byLang] = await Promise.all([
    Feedback.countDocuments({ status: 'pending' }),
    Feedback.countDocuments({ status: 'approved' }),
    Feedback.countDocuments({ status: 'rejected' }),
    Feedback.aggregate([
      { $match: { status: 'approved' } },
      { $group: { _id: '$language', count: { $sum: 1 } } },
    ]),
  ]);

  const approvedByLanguage = { en: 0, bn: 0, hi: 0 };
  byLang.forEach((l) => {
    if (l._id in approvedByLanguage) approvedByLanguage[l._id] = l.count;
  });

  return {
    pending,
    approved,
    rejected,
    approvedByLanguage,
  };
}

export async function getApprovedFeedbackExport({ since, unusedOnly = true }) {
  const filter = { status: 'approved' };
  if (since) filter.reviewedAt = { $gte: new Date(since) };
  if (unusedOnly) filter.usedInModelVersions = { $size: 0 };

  const items = await Feedback.find(filter).lean();
  return items.map((i) => ({
    feedbackId: String(i._id),
    text: i.textSnapshot,
    label: i.finalLabel,
    language: i.language,
    textHash: i.textHash,
  }));
}
