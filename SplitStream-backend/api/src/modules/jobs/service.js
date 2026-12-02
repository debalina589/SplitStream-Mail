import mongoose from 'mongoose';
import { Job } from '../../db/models/job.js';
import { Feedback } from '../../db/models/feedback.js';
import { publishJob } from '../../queue/publisher.js';
import { detectLanguage } from '../../utils/language.js';
import { sha256Hash } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { parseEmlBuffer } from './emlParser.js';

export function makePreview(text, maxChars = 120) {
  if (!text) return '';
  const collapsed = text.replace(/\s+/g, ' ').trim();
  return collapsed.length > maxChars ? `${collapsed.slice(0, maxChars)}...` : collapsed;
}

export async function createTextJob({ userId, subject, body, classifier, idempotencyKey }) {
  if (idempotencyKey) {
    const existing = await Job.findOne({ userId, idempotencyKey });
    if (existing) {
      return { id: String(existing._id), status: existing.status };
    }
  }

  // Strip null bytes and control chars (except tab and newline)
  const cleanBody = body.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  const cleanSubject = (subject || '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  const language = detectLanguage(cleanSubject, cleanBody);
  const preview = makePreview(cleanBody);
  const textHash = sha256Hash(cleanBody);

  // Extract URLs
  const urlRegex = /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi;
  const links = (cleanBody.match(urlRegex) || []).map((u) => u.replace(/[.,;:!?)]+$/, ''));

  const job = await Job.create({
    userId,
    source: 'text',
    subject: cleanSubject,
    body: cleanBody,
    preview,
    links: links.slice(0, 100),
    language,
    textHash,
    classifier: classifier || 'logistic_regression',
    status: 'queued',
    publishState: 'pending',
    idempotencyKey: idempotencyKey || undefined,
  });

  try {
    await publishJob(job._id);
    job.publishState = 'published';
    job.publishedAt = new Date();
    await job.save();
  } catch (err) {
    // If publish fails, delete job and return 503
    await Job.deleteOne({ _id: job._id });
    throw err;
  }

  return { id: String(job._id), status: 'queued' };
}

export async function createEmlJob({ userId, buffer, idempotencyKey }) {
  if (idempotencyKey) {
    const existing = await Job.findOne({ userId, idempotencyKey });
    if (existing) {
      return { id: String(existing._id), status: existing.status };
    }
  }

  const parsed = await parseEmlBuffer(buffer);
  const language = detectLanguage(parsed.subject, parsed.body);
  const preview = makePreview(parsed.body);
  const textHash = sha256Hash(parsed.body);

  const job = await Job.create({
    userId,
    source: 'eml',
    subject: parsed.subject,
    body: parsed.body,
    preview,
    links: parsed.links,
    anchorTexts: parsed.anchorTexts,
    attachments: parsed.attachments,
    language,
    textHash,
    status: 'queued',
    publishState: 'pending',
    idempotencyKey: idempotencyKey || undefined,
  });

  try {
    await publishJob(job._id);
    job.publishState = 'published';
    job.publishedAt = new Date();
    await job.save();
  } catch (err) {
    await Job.deleteOne({ _id: job._id });
    throw err;
  }

  return { id: String(job._id), status: 'queued' };
}

export async function getJobById(jobId, userId) {
  const job = await Job.findOne({ _id: jobId, userId });
  if (!job) {
    throw new AppError('NOT_FOUND', 404, 'Job not found.');
  }

  return formatJob(job, true);
}

export async function listJobs({ userId, query }) {
  const filter = { userId };

  if (query.status) {
    const statuses = query.status.split(',').map((s) => s.trim());
    filter.status = { $in: statuses };
  }
  if (query.source) {
    filter.source = query.source;
  }
  if (query.label) {
    filter['result.label'] = query.label;
  }
  if (query.language) {
    filter.language = query.language;
  }
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }
  if (query.q) {
    // Escaped regex for search
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ subject: regex }, { preview: regex }];
  }

  let sort = { createdAt: -1 };
  if (query.sort) {
    const [field, dir] = query.sort.split(':');
    const direction = dir === 'asc' ? 1 : -1;
    if (['createdAt', 'completedAt', 'status'].includes(field)) {
      sort = { [field]: direction };
    }
  }

  const page = query.page || 1;
  const pageSize = query.pageSize || 20;
  const skip = (page - 1) * pageSize;

  const [total, jobs] = await Promise.all([
    Job.countDocuments(filter),
    Job.find(filter).sort(sort).skip(skip).limit(pageSize).lean(),
  ]);

  return {
    data: jobs.map((j) => formatJob(j, false)),
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize) || 1,
    },
  };
}

export async function deleteJob(jobId, userId) {
  const job = await Job.findOne({ _id: jobId, userId });
  if (!job) {
    throw new AppError('NOT_FOUND', 404, 'Job not found.');
  }

  // Delete pending feedback
  await Feedback.deleteMany({ jobId: job._id, status: 'pending' });
  await Job.deleteOne({ _id: job._id });
}

export function formatJob(job, includeDetails = false) {
  const formatted = {
    id: String(job._id),
    source: job.source,
    batchId: job.batchId ? String(job.batchId) : null,
    status: job.status,
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
    subject: job.subject || '',
    preview: job.preview || '',
    language: job.language,
    classifier: job.classifier,
    modelVersion: job.modelVersion || null,
    createdAt: job.createdAt ? job.createdAt.toISOString() : null,
    completedAt: job.completedAt ? job.completedAt.toISOString() : null,
    processingMs: job.processingMs || null,
    result: null,
    error: job.error || null,
  };

  if (job.status === 'completed' && job.result) {
    formatted.result = {
      label: job.result.label,
      probability: job.result.probability,
      lowInformation: job.result.lowInformation,
      linkSummary: job.result.linkSummary,
      links: job.result.links || [],
    };
    if (includeDetails) {
      formatted.result.explanation = job.result.explanation;
      formatted.body = job.body;
      formatted.attachments = job.attachments || [];
    }
  }

  if (job.feedback) {
    formatted.feedback = {
      submitted: true,
      status: job.feedback.status,
    };
  }

  return formatted;
}
