import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { logger } from '../utils/logger.js';
import { config } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workspaceCache = path.resolve(__dirname, '../../../.cache/mongodb-binaries');
process.env.MONGOMS_DOWNLOAD_DIR = workspaceCache;

let memServer = null;

export async function connectDB(uri = config.mongoUri) {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000,
    });
    logger.info(`MongoDB connected successfully at ${uri}`);
  } catch (err) {
    if (config.env === 'development' || !config.isProd) {
      logger.warn('Could not connect to external MongoDB server. Starting in-memory MongoDB fallback for local development...');
      try {
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        memServer = await MongoMemoryServer.create({
          binary: {
            downloadDir: workspaceCache,
          },
        });
        const memUri = memServer.getUri();
        await mongoose.connect(memUri);
        logger.info(`In-memory MongoDB started and connected successfully at ${memUri}`);
        return;
      } catch (memErr) {
        logger.error({ memErr }, 'Failed to start in-memory MongoDB fallback.');
      }
    }
    logger.error({ err }, 'MongoDB connection failed.');
    throw err;
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memServer) {
    await memServer.stop();
    memServer = null;
  }
}
