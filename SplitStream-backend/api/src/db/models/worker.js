import mongoose from 'mongoose';

const workerSchema = new mongoose.Schema(
  {
    _id: { type: String }, // workerId
    host: { type: String, required: true },
    pid: { type: Number, required: true },
    managed: { type: Boolean, default: true },
    status: { type: String, enum: ['idle', 'busy', 'stopping', 'lost'], default: 'idle' },
    modelVersion: { type: String, default: 'stub-1' },
    readyFor: { type: String, default: null },
    currentJobs: { type: Number, default: 0 },
    cpuPct: { type: Number, default: 0 },
    ramMB: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now, index: { expires: '120s' } }
  },
  { _id: false }
);

export const Worker = mongoose.model('Worker', workerSchema);
