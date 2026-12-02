import mongoose from 'mongoose';
import { Batch } from '../../db/models/batch.js';
import { Job } from '../../db/models/job.js';
import { Event } from '../../db/models/event.js';
import { publishBatchJobs } from '../../queue/publisher.js';
import { parseAndValidateCsv } from './csvParser.js';
import { detectLanguage } from '../../utils/language.js';
import { sha256Hash } from '../../utils/crypto.js';
import { makePreview, formatJob } from '../jobs/service.js';
import { AppError } from '../../utils/errors.js';

export async function createCsvBatch({ userId, buffer, fileName }) {
  // Validate all rows first
  const rows = await parseAndValidateCsv(buffer);

  const batch = await Batch.create({
    userId,
    source: 'csv',
    fileName: fileName || 'batch.csv',
    total: rows.length,
  });

  const urlRegex = /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi;
  const jobsToInsert = rows.map((r) => {
    const cleanBody = r.body.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    const cleanSubject = (r.subject || '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    const language = detectLanguage(cleanSubject, cleanBody);
    const links = (cleanBody.match(urlRegex) || []).map((u) => u.replace(/[.,;:!?)]+$/, ''));

    return {
      userId,
      batchId: batch._id,
      rowIndex: r.rowIndex,
      source: 'csv',
      subject: cleanSubject,
      body: cleanBody,
      preview: makePreview(cleanBody),
      links: links.slice(0, 100),
      language,
      textHash: sha256Hash(cleanBody),
      classifier: 'logistic_regression',
      status: 'queued',
      publishState: 'pending',
    };
  });

  // Chunked insert in batches of 500
  const insertedJobIds = [];
  const CHUNK_SIZE = 500;
  for (let i = 0; i < jobsToInsert.length; i += CHUNK_SIZE) {
    const chunk = jobsToInsert.slice(i, i + CHUNK_SIZE);
    const docs = await Job.insertMany(chunk, { ordered: false });
    docs.forEach((d) => insertedJobIds.push(d._id));
  }

  // Publish jobs
  try {
    await publishBatchJobs(insertedJobIds, 200);
    await Job.updateMany({ _id: { $in: insertedJobIds } }, { $set: { publishState: 'published', publishedAt: new Date() } });
  } catch (err) {
    // If first chunk publish fails, delete batch and created jobs
    if (insertedJobIds.length <= 200) {
      await Job.deleteMany({ batchId: batch._id });
      await Batch.deleteOne({ _id: batch._id });
      throw err;
    }
    // If later chunk fails, sweeper will pick up remaining publishState: 'pending' jobs
  }

  return {
    id: String(batch._id),
    total: batch.total,
    status: 'processing',
  };
}

export async function getBatchById(batchId, userId) {
  const batch = await Batch.findOne({ _id: batchId, userId });
  if (!batch) {
    throw new AppError('NOT_FOUND', 404, 'Batch not found.');
  }

  // Derive counts from jobs
  const counts = await Job.aggregate([
    { $match: { batchId: batch._id } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const summaryAgg = await Job.aggregate([
    { $match: { batchId: batch._id, status: 'completed' } },
    { $group: { _id: '$result.label', count: { $sum: 1 } } },
  ]);

  let completed = 0;
  let failed = 0;
  let queued = 0;
  let processing = 0;
  let retrying = 0;

  counts.forEach((c) => {
    if (c._id === 'completed') completed = c.count;
    else if (c._id === 'failed') failed = c.count;
    else if (c._id === 'queued') queued = c.count;
    else if (c._id === 'processing') processing = c.count;
    else if (c._id === 'retrying') retrying = c.count;
  });

  const pendingCount = queued + processing + retrying;
  let status = 'processing';
  if (pendingCount === 0) {
    if (failed === 0) status = 'completed';
    else if (completed === 0) status = 'failed';
    else status = 'completed_with_errors';

    if (!batch.completedAt) {
      batch.completedAt = new Date();
      await batch.save();
    }
  }

  const summary = { spam: 0, not_spam: 0 };
  summaryAgg.forEach((s) => {
    if (s._id === 'spam') summary.spam = s.count;
    if (s._id === 'not_spam') summary.not_spam = s.count;
  });

  return {
    id: String(batch._id),
    source: batch.source,
    fileName: batch.fileName,
    status,
    total: batch.total,
    completed,
    failed,
    queued: pendingCount,
    createdAt: batch.createdAt.toISOString(),
    completedAt: batch.completedAt ? batch.completedAt.toISOString() : null,
    summary,
  };
}

export async function listBatchJobs(batchId, userId, query) {
  const batch = await Batch.findOne({ _id: batchId, userId });
  if (!batch) throw new AppError('NOT_FOUND', 404, 'Batch not found.');

  const filter = { batchId: batch._id, userId };
  if (query.status) filter.status = query.status;
  if (query.label) filter['result.label'] = query.label;

  const page = Number(query.page) || 1;
  const pageSize = Number(query.pageSize) || 20;
  const skip = (page - 1) * pageSize;

  const [total, jobs] = await Promise.all([
    Job.countDocuments(filter),
    Job.find(filter).sort({ rowIndex: 1 }).skip(skip).limit(pageSize).lean(),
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

export async function exportBatchCsv(batchId, userId) {
  const batch = await Batch.findOne({ _id: batchId, userId });
  if (!batch) throw new AppError('NOT_FOUND', 404, 'Batch not found.');

  const jobs = await Job.find({ batchId: batch._id, userId }).sort({ rowIndex: 1 }).lean();

  const sanitizeCell = (val) => {
    if (val === null || val === undefined) return '';
    let str = String(val);
    // Spreadsheet formula injection guard: prefix = + - @ with '
    if (/^[=+\-@]/.test(str)) {
      str = `'${str}`;
    }
    // Escape quotes and wrap in quotes if needed
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = ['row_id', 'subject', 'label', 'probability', 'language', 'link_summary', 'status'];
  const lines = [headers.join(',')];

  for (const j of jobs) {
    const rowId = j.rowIndex !== null && j.rowIndex !== undefined ? j.rowIndex : String(j._id);
    const subject = j.subject || '';
    const label = j.result ? j.result.label : '';
    const probability = j.result && j.result.probability !== undefined ? j.result.probability : '';
    const language = j.language || '';
    const linkSummary = j.result ? j.result.linkSummary : '';
    const status = j.status;

    lines.push([
      sanitizeCell(rowId),
      sanitizeCell(subject),
      sanitizeCell(label),
      sanitizeCell(probability),
      sanitizeCell(language),
      sanitizeCell(linkSummary),
      sanitizeCell(status),
    ].join(','));
  }

  return lines.join('\n');
}

export async function retryFailedBatchJobs(batchId, userId) {
  const batch = await Batch.findOne({ _id: batchId, userId });
  if (!batch) throw new AppError('NOT_FOUND', 404, 'Batch not found.');

  const failedJobs = await Job.find({ batchId: batch._id, userId, status: 'failed' });
  if (failedJobs.length === 0) {
    return { retriedCount: 0 };
  }

  const jobIds = failedJobs.map((j) => j._id);
  await Job.updateMany(
    { _id: { $in: jobIds } },
    {
      $set: {
        status: 'queued',
        attempts: 0,
        publishState: 'pending',
        error: null,
      },
    }
  );

  await publishBatchJobs(jobIds, 200);
  await Job.updateMany({ _id: { $in: jobIds } }, { $set: { publishState: 'published', publishedAt: new Date() } });

  await Event.create({
    type: 'batch_retry',
    at: new Date(),
    actor: String(userId),
    details: { batchId: String(batch._id), retriedCount: jobIds.length },
  });

  return { retriedCount: jobIds.length };
}
