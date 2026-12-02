import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, enum: ['csv', 'gmail'], required: true },
    fileName: { type: String, default: null },
    total: { type: Number, required: true },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export const Batch = mongoose.model('Batch', batchSchema);
