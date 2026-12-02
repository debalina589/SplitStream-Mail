import { getConfirmChannel } from './connection.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../utils/errors.js';
import { config } from '../config.js';

export async function publishJob(jobId) {
  if (config.env === 'test') {
    return true;
  }
  try {
    const ch = await getConfirmChannel();
    const payload = Buffer.from(JSON.stringify({ jobId: String(jobId), v: 1 }));

    ch.publish('jobs.exchange', 'check', payload, {
      persistent: true,
      contentType: 'application/json',
      messageId: String(jobId),
    });

    await ch.waitForConfirms();
    return true;
  } catch (err) {
    logger.error({ err, jobId }, 'Failed to publish job to RabbitMQ.');
    throw new AppError('QUEUE_UNAVAILABLE', 503, 'Message queue is currently unavailable. Please try again later.');
  }
}

export async function publishBatchJobs(jobIds, chunkSize = 200) {
  if (config.env === 'test') {
    return true;
  }
  const ch = await getConfirmChannel();
  for (let i = 0; i < jobIds.length; i += chunkSize) {
    const chunk = jobIds.slice(i, i + chunkSize);
    for (const jobId of chunk) {
      const payload = Buffer.from(JSON.stringify({ jobId: String(jobId), v: 1 }));
      ch.publish('jobs.exchange', 'check', payload, {
        persistent: true,
        contentType: 'application/json',
        messageId: String(jobId),
      });
    }
    await ch.waitForConfirms();
  }
}

export async function publishModelControl(cmd, version = null) {
  if (config.env === 'test') {
    return true;
  }
  const ch = await getConfirmChannel();
  const payload = Buffer.from(JSON.stringify({ cmd, version }));
  ch.publish('model.control', '', payload, {
    contentType: 'application/json',
  });
  await ch.waitForConfirms();
}

export async function publishRetrain(candidateVersion, parentVersion) {
  if (config.env === 'test') {
    return true;
  }
  const ch = await getConfirmChannel();
  const payload = Buffer.from(JSON.stringify({
    type: 'retrain',
    candidate: candidateVersion,
    parent: parentVersion
  }));
  ch.sendToQueue('training.queue', payload, {
    persistent: true,
    contentType: 'application/json'
  });
  await ch.waitForConfirms();
}
