import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    predictedLabel: { type: String, enum: ['spam', 'not_spam'], required: true },
    suggestedLabel: { type: String, enum: ['spam', 'not_spam'], required: true },
    comment: { type: String, maxlength: 500, default: '' },
    language: { type: String, enum: ['en', 'bn', 'hi', 'mixed', 'unknown'], default: 'unknown' },
    textHash: { type: String, default: '', index: true },
    textSnapshot: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    finalLabel: { type: String, enum: ['spam', 'not_spam'], default: null },
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewNote: { type: String, default: '' },
    reviewedAt: { type: Date, default: null },
    usedInModelVersions: [{ type: String }]
  },
  { timestamps: true }
);

export const Feedback = mongoose.model('Feedback', feedbackSchema);
