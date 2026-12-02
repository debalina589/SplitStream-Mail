import { Model } from '../../db/models/model.js';
import { System } from '../../db/models/system.js';
import { Worker } from '../../db/models/worker.js';
import { Feedback } from '../../db/models/feedback.js';
import { Event } from '../../db/models/event.js';
import { publishModelControl, publishRetrain } from '../../queue/publisher.js';
import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

export async function listModels() {
  const models = await Model.find().sort({ createdAt: -1 }).lean();
  return models.map((m) => ({
    version: m.version,
    classifier: m.classifier,
    status: m.status,
    trainedAt: m.createdAt.toISOString(),
    trainingSamples: m.trainingSamples || { en: 0, bn: 0, hi: 0 },
    metrics: m.metrics || {},
    evaluation: m.evaluation || { passed: false, rules: [] },
    fixedTestSetId: m.fixedTestSetId,
  }));
}

export async function triggerRetrain({ useApprovedFeedback = true }) {
  const system = await System.findById('system');
  if (system && (system.trainingRunning || system.deploy?.state !== 'idle')) {
    throw new AppError('CONFLICT', 409, 'Training or deployment already in progress.');
  }

  // Check approved feedback threshold (min 20)
  const approvedCount = await Feedback.countDocuments({ status: 'approved' });
  if (approvedCount < 20) {
    throw new AppError('CONFLICT', 409, `At least 20 approved feedback items required to retrain (current: ${approvedCount}).`);
  }

  const activeModel = system ? system.activeModel : 'stub-1';
  const candidateVersion = `v${Date.now()}`;

  await Model.create({
    version: candidateVersion,
    parent: activeModel,
    status: 'candidate',
    evaluation: { passed: null, rules: [] },
  });

  await System.updateOne({ _id: 'system' }, { $set: { trainingRunning: true } }, { upsert: true });

  await publishRetrain(candidateVersion, activeModel);

  await Event.create({
    type: 'model_retrain',
    at: new Date(),
    actor: 'admin',
    details: { candidateVersion, parent: activeModel, approvedCount },
  });

  return { candidateVersion };
}

export async function deployModel(version) {
  const model = await Model.findOne({ version });
  if (!model) throw new AppError('NOT_FOUND', 404, `Model version ${version} not found.`);

  if (model.status !== 'candidate') {
    throw new AppError('CONFLICT', 409, `Only candidate models can be deployed (current status: ${model.status}).`);
  }

  if (!model.evaluation || model.evaluation.passed !== true) {
    throw new AppError('EVALUATION_NOT_PASSED', 422, 'Model candidate has not passed test set evaluation.');
  }

  const system = await System.findById('system');
  if (system && system.deploy?.state !== 'idle') {
    throw new AppError('CONFLICT', 409, 'A deployment is already in progress.');
  }

  const oldVersion = system ? system.activeModel : 'stub-1';

  // Lock deployment
  await System.updateOne(
    { _id: 'system' },
    { $set: { 'deploy.state': 'draining', 'deploy.target': version, 'deploy.startedAt': new Date() } },
    { upsert: true }
  );

  // Background deploy task (drain -> switch)
  runDeployWorkflow(version, oldVersion).catch((err) => {
    logger.error({ err, version }, 'Deploy workflow failed.');
  });

  return { state: 'draining', target: version };
}

async function runDeployWorkflow(targetVersion, oldVersion) {
  await Event.create({
    type: 'deploy_started',
    at: new Date(),
    actor: 'admin',
    version: targetVersion,
    details: { from: oldVersion, to: targetVersion },
  });

  try {
    // 1. Send prepare message to workers
    await publishModelControl('prepare', targetVersion);

    // 2. Wait up to 30s for live workers to report readyFor === targetVersion
    const startTime = Date.now();
    let allReady = false;

    while (Date.now() - startTime < 30000) {
      const threshold = new Date(Date.now() - 15000);
      const liveWorkers = await Worker.find({ lastSeenAt: { $gte: threshold } });
      if (liveWorkers.length === 0 || liveWorkers.every((w) => w.readyFor === targetVersion)) {
        allReady = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }

    if (!allReady) {
      throw new Error('Readiness timeout waiting for workers to prepare new model version.');
    }

    // 3. Switch: publish activate message
    await publishModelControl('activate', targetVersion);

    // 4. Update system and model records
    await System.updateOne(
      { _id: 'system' },
      {
        $set: {
          activeModel: targetVersion,
          previousModel: oldVersion,
          'deploy.state': 'done',
        },
      }
    );

    await Model.updateOne({ version: targetVersion }, { $set: { status: 'active' } });
    if (oldVersion) {
      await Model.updateOne({ version: oldVersion }, { $set: { status: 'retired' } });
    }

    // Reset deploy lock
    await System.updateOne({ _id: 'system' }, { $set: { 'deploy.state': 'idle', 'deploy.target': null } });

    await Event.create({
      type: 'deploy_done',
      at: new Date(),
      actor: 'system',
      version: targetVersion,
      details: { activeModel: targetVersion },
    });
  } catch (err) {
    // Rollback / abort
    await publishModelControl('abort');
    await System.updateOne({ _id: 'system' }, { $set: { 'deploy.state': 'idle', 'deploy.target': null } });
    await Event.create({
      type: 'deploy_failed',
      at: new Date(),
      actor: 'system',
      version: targetVersion,
      details: { error: err.message },
    });
  }
}

export async function rollbackModel(version) {
  const system = await System.findById('system');
  if (!system || system.previousModel !== version) {
    throw new AppError('CONFLICT', 409, `Can only rollback to the previous active model (${system?.previousModel || 'none'}).`);
  }

  const model = await Model.findOne({ version });
  if (!model) throw new AppError('NOT_FOUND', 404, 'Rollback model not found in registry.');

  const currentVersion = system.activeModel;

  // Mark rollback model as candidate and deploy it
  model.status = 'candidate';
  model.evaluation = { passed: true, rules: [] };
  await model.save();

  return deployModel(version);
}

export async function compareModels(versionA, versionB) {
  const [modelA, modelB] = await Promise.all([
    Model.findOne({ version: versionA }).lean(),
    Model.findOne({ version: versionB }).lean(),
  ]);

  if (!modelA || !modelB) {
    throw new AppError('NOT_FOUND', 404, 'One or both model versions not found for comparison.');
  }

  const metricsA = modelA.metrics || {};
  const metricsB = modelB.metrics || {};
  const deltas = {};

  ['en', 'bn', 'hi', 'overall'].forEach((lang) => {
    const a = metricsA[lang] || {};
    const b = metricsB[lang] || {};
    deltas[lang] = {
      f1Delta: (b.f1 || 0) - (a.f1 || 0),
      accuracyDelta: (b.accuracy || 0) - (a.accuracy || 0),
      precisionDelta: (b.precision || 0) - (a.precision || 0),
      recallDelta: (b.recall || 0) - (a.recall || 0),
    };
  });

  return {
    a: modelA,
    b: modelB,
    deltas,
  };
}
