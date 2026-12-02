import mongoose from 'mongoose';

const gmailConnectionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    googleEmail: { type: String, required: true },
    scope: { type: String, default: 'gmail.readonly' },
    accessTokenEnc: { type: String, required: true, select: false },
    refreshTokenEnc: { type: String, default: null, select: false },
    expiresAt: { type: Date, default: null },
    status: { type: String, enum: ['active', 'revoked'], default: 'active' },
    connectedAt: { type: Date, default: Date.now },
    lastUsedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

export const GmailConnection = mongoose.model('GmailConnection', gmailConnectionSchema);
