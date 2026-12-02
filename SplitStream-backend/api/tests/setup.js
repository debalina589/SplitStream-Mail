import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import session from 'express-session';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from '../src/app.js';
import { createIndexes } from '../src/db/indexes.js';
import { Model } from '../src/db/models/model.js';
import { System } from '../src/db/models/system.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workspaceCache = path.resolve(__dirname, '../../.cache/mongodb-binaries');

let mongod;

// In-memory memory-store for sessions during testing
const memoryStore = new session.MemoryStore();
export const testApp = createApp(memoryStore);

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({
    binary: { downloadDir: workspaceCache },
  });
  const uri = mongod.getUri();
  await mongoose.connect(uri);
  await createIndexes();

  // Seed stub model and system doc
  await Model.create({
    version: 'stub-1',
    status: 'active',
    classifiers: ['logistic_regression', 'naive_bayes'],
    defaultClassifier: 'logistic_regression',
    evaluation: { passed: true, rules: [] },
  });

  await System.create({
    _id: 'system',
    activeModel: 'stub-1',
    deploy: { state: 'idle' },
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

afterEach(async () => {
  // Clear jobs and feedback after each test if needed
});
