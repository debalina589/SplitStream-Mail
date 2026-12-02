import * as batchService from './service.js';
import { AppError } from '../../utils/errors.js';

export async function createBatch(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('VALIDATION_ERROR', 400, 'A CSV file is required in field "file".');
    }
    const result = await batchService.createCsvBatch({
      userId: req.session.userId,
      buffer: req.file.buffer,
      fileName: req.file.originalname,
    });
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function getBatch(req, res, next) {
  try {
    const batch = await batchService.getBatchById(req.params.id, req.session.userId);
    res.status(200).json({ data: batch });
  } catch (err) {
    next(err);
  }
}

export async function listBatchJobs(req, res, next) {
  try {
    const result = await batchService.listBatchJobs(req.params.id, req.session.userId, req.query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function exportBatch(req, res, next) {
  try {
    const csvContent = await batchService.exportBatchCsv(req.params.id, req.session.userId);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="batch-${req.params.id}-results.csv"`);
    res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
}

export async function getTemplate(_req, res) {
  const sampleCsv = `subject,body
"Account Security Alert","Please verify your login at http://192.168.0.5/login immediately to prevent account suspension."
"জরুরী নোটিফিকেশন","আপনার একাউন্টে নতুন নোটিফিকেশন এসেছে। অনুগ্রহ করে বিস্তারিত দেখে নিন।"
`;
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="splitstream-template.csv"');
  res.status(200).send(sampleCsv);
}

export async function retryFailed(req, res, next) {
  try {
    const result = await batchService.retryFailedBatchJobs(req.params.id, req.session.userId);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
}
