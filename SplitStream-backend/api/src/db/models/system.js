import mongoose from 'mongoose';

const systemSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'system' },
    activeModel: { type: String, default: 'stub-1' },
    previousModel: { type: String, default: null },
    deploy: {
      state: { type: String, enum: ['idle', 'draining', 'switching', 'done', 'failed'], default: 'idle' },
      target: { type: String, default: null },
      startedAt: { type: Date, default: null }
    },
    trainingRunning: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const System = mongoose.model('System', systemSchema);
