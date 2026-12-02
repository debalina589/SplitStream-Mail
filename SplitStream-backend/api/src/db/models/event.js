import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, index: true },
    at: { type: Date, default: Date.now },
    level: { type: String, enum: ['info', 'warn', 'error'], default: 'info' },
    actor: { type: String, default: 'system' },
    workerId: { type: String, default: null },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', default: null },
    version: { type: String, default: null },
    details: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { timestamps: false }
);

// TTL index 30 days (2592000 seconds)
eventSchema.index({ at: 1 }, { expireAfterSeconds: 2592000 });
eventSchema.index({ type: 1, at: -1 });

export const Event = mongoose.model('Event', eventSchema);
