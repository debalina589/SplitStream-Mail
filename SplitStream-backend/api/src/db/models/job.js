import mongoose from 'mongoose';

const linkResultSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    indicators: [{ type: String }],
    severity: { type: String, enum: ['high', 'medium', 'low', 'none'], default: 'none' }
  },
  { _id: false }
);

const explanationFeatureSchema = new mongoose.Schema(
  {
    term: { type: String, required: true },
    contribution: { type: Number, required: true },
    kind: { type: String, enum: ['word', 'char'], default: 'word' }
  },
  { _id: false }
);

const jobResultSchema = new mongoose.Schema(
  {
    label: { type: String, enum: ['spam', 'not_spam'], required: true },
    probability: { type: Number, required: true },
    lowInformation: { type: Boolean, default: false },
    explanation: {
      method: { type: String, required: true },
      features: [explanationFeatureSchema]
    },
    links: [linkResultSchema],
    linkSummary: { type: String, enum: ['warning', 'none_found', 'no_links'], required: true }
  },
  { _id: false }
);

const attachmentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    contentType: { type: String },
    size: { type: Number, required: true }
  },
  { _id: false }
);

const anchorTextSchema = new mongoose.Schema(
  {
    href: { type: String, required: true },
    text: { type: String, required: true }
  },
  { _id: false }
);

const jobSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, enum: ['text', 'eml', 'csv', 'gmail'], required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', default: null },
    rowIndex: { type: Number, default: null },
    gmailMessageId: { type: String, default: null },

    subject: { type: String, default: '' },
    body: { type: String, required: true },
    preview: { type: String, default: '' },
    links: [{ type: String }],
    anchorTexts: [anchorTextSchema],
    attachments: [attachmentSchema],

    language: { type: String, enum: ['en', 'bn', 'hi', 'mixed', 'unknown'], default: 'unknown' },
    textHash: { type: String, default: '' },
    classifier: { type: String, default: 'logistic_regression' },

    status: {
      type: String,
      enum: ['queued', 'processing', 'retrying', 'completed', 'failed'],
      default: 'queued',
      index: true
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    claimToken: { type: String, default: null },
    workerId: { type: String, default: null },
    leaseExpiresAt: { type: Date, default: null },

    publishState: { type: String, enum: ['pending', 'published'], default: 'pending', index: true },
    publishedAt: { type: Date, default: null },
    idempotencyKey: { type: String, default: undefined },

    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    processingMs: { type: Number, default: null },
    totalMs: { type: Number, default: null },
    modelVersion: { type: String, default: null },

    result: { type: jobResultSchema, default: null },
    error: {
      code: { type: String },
      message: { type: String }
    },
    feedback: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'Feedback' },
      status: { type: String, enum: ['pending', 'approved', 'rejected'] }
    }
  },
  { timestamps: true }
);

export const Job = mongoose.model('Job', jobSchema);
