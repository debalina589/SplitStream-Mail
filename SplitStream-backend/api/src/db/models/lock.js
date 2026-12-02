import mongoose from 'mongoose';

const lockSchema = new mongoose.Schema(
  {
    _id: { type: String }, // e.g. "sweeper"
    owner: { type: String, required: true },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

lockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Lock = mongoose.model('Lock', lockSchema);
