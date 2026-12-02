import mongoose from 'mongoose';

const scalingConfigSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'scaling' },
    min: { type: Number, default: 1 },
    max: { type: Number, default: 4 },
    scaleUpQueueThreshold: { type: Number, default: 20 },
    cooldownSeconds: { type: Number, default: 60 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

export const ScalingConfig = mongoose.model('ScalingConfig', scalingConfigSchema);
