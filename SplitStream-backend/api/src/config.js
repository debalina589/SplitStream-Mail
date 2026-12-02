import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

const num = (v, fallback) => (v !== undefined && v !== '' ? Number(v) : fallback);

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: num(process.env.PORT, 4000),
  sessionSecret: process.env.SESSION_SECRET || 'dev-session-secret-at-least-32-chars-long-12345',
  csrfSecret: process.env.CSRF_SECRET || 'dev-csrf-secret-at-least-32-chars-long-12345',
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/splitstream',
  rabbitUrl: process.env.RABBIT_URL || 'amqp://guest:guest@localhost:5672',
  rabbitMgmtUrl: process.env.RABBIT_MGMT_URL || 'http://localhost:15672',
  rabbitMgmtUser: process.env.RABBIT_MGMT_USER || 'guest',
  rabbitMgmtPass: process.env.RABBIT_MGMT_PASS || 'guest',

  maxEmlMB: num(process.env.MAX_EML_MB, 5),
  maxCsvMB: num(process.env.MAX_CSV_MB, 10),
  maxCsvRows: num(process.env.MAX_CSV_ROWS, 5000),
  maxBodyChars: num(process.env.MAX_BODY_CHARS, 50000),
  maxAttempts: num(process.env.MAX_ATTEMPTS, 3),
  jobLeaseSeconds: num(process.env.JOB_LEASE_SECONDS, 120),

  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/v1/gmail/callback',
  tokenEncKey: process.env.TOKEN_ENC_KEY || 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  internalToken: process.env.INTERNAL_TOKEN || 'internal-dev-token-secret-12345',

  workerMin: num(process.env.WORKER_MIN, 1),
  workerMax: num(process.env.WORKER_MAX, 4),
  workerHardCap: num(process.env.WORKER_HARD_CAP, 6),
  scaleUpQueueThreshold: num(process.env.SCALE_UP_QUEUE_THRESHOLD, 20),
  scaleCooldownSeconds: num(process.env.SCALE_COOLDOWN_SECONDS, 60),

  predictor: process.env.PREDICTOR || 'stub',
  modelDir: process.env.MODEL_DIR || './ml/artifacts',
};
