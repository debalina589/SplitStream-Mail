import mongoose from 'mongoose';

const modelSchema = new mongoose.Schema(
  {
    version: { type: String, required: true, unique: true },
    classifier: { type: String, default: 'logistic_regression' },
    status: { type: String, enum: ['candidate', 'active', 'retired', 'rejected'], default: 'candidate', index: true },
    parent: { type: String, default: null },
    artifactPath: { type: String, default: '' },
    classifiers: [{ type: String }],
    defaultClassifier: { type: String, default: 'logistic_regression' },
    trainingSamples: {
      en: { type: Number, default: 0 },
      bn: { type: Number, default: 0 },
      hi: { type: Number, default: 0 }
    },
    metrics: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {}
    },
    evaluation: {
      passed: { type: Boolean, default: null },
      rules: [{ name: String, ok: Boolean, detail: String }]
    },
    fixedTestSetId: { type: String, default: 'test-v1' },
    deploy: {
      state: { type: String, enum: ['idle', 'draining', 'switching', 'done', 'failed'], default: 'idle' },
      startedAt: { type: Date, default: null },
      finishedAt: { type: Date, default: null }
    }
  },
  { timestamps: true }
);

export const Model = mongoose.model('Model', modelSchema);
