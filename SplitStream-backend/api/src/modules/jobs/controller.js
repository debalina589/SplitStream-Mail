import * as jobService from './service.js';
import { AppError } from '../../utils/errors.js';

export async function createJob(req, res, next) {
  try {
    const idempotencyKey = req.headers['idempotency-key'];
    const result = await jobService.createTextJob({
      userId: req.session.userId,
      subject: req.body.subject,
      body: req.body.body,
      classifier: req.body.classifier,
      idempotencyKey,
    });
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function createEmlJob(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('VALIDATION_ERROR', 400, 'An .eml file is required in field "file".');
    }
    const idempotencyKey = req.headers['idempotency-key'];
    const result = await jobService.createEmlJob({
      userId: req.session.userId,
      buffer: req.file.buffer,
      idempotencyKey,
    });
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function getJob(req, res, next) {
  try {
    const job = await jobService.getJobById(req.params.id, req.session.userId);
    res.status(200).json({ data: job });
  } catch (err) {
    next(err);
  }
}

export async function listJobs(req, res, next) {
  try {
    const result = await jobService.listJobs({
      userId: req.session.userId,
      query: req.query,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function deleteJob(req, res, next) {
  try {
    await jobService.deleteJob(req.params.id, req.session.userId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
