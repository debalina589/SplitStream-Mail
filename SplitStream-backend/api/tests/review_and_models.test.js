import request from 'supertest';
import { testApp } from './setup.js';
import { User } from '../src/db/models/user.js';
import { Job } from '../src/db/models/job.js';
import { Model } from '../src/db/models/model.js';
import argon2 from 'argon2';

describe('Review & Models Admin API', () => {
  let adminAgent;
  let reviewerAgent;
  let userAgent;
  let userCsrfToken;
  let adminCsrfToken;
  let reviewerCsrfToken;
  let completedJobId;

  beforeAll(async () => {
    const passwordHash = await argon2.hash('Password123!', { type: argon2.argon2id });

    // Seed reviewer and admin directly in DB
    await User.create({
      name: 'Admin Test',
      email: 'admin_test@example.com',
      passwordHash,
      role: 'admin',
    });

    await User.create({
      name: 'Reviewer Test',
      email: 'reviewer_test@example.com',
      passwordHash,
      role: 'reviewer',
    });

    adminAgent = request.agent(testApp);
    reviewerAgent = request.agent(testApp);
    userAgent = request.agent(testApp);

    // Each agent fetches its own CSRF token
    const adminCsrfRes = await adminAgent.get('/api/v1/auth/csrf');
    adminCsrfToken = adminCsrfRes.body.data.token;

    const revCsrfRes = await reviewerAgent.get('/api/v1/auth/csrf');
    reviewerCsrfToken = revCsrfRes.body.data.token;

    const userCsrfRes = await userAgent.get('/api/v1/auth/csrf');
    userCsrfToken = userCsrfRes.body.data.token;

    // Login users
    const adminLogin = await adminAgent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', adminCsrfToken)
      .send({ email: 'admin_test@example.com', password: 'Password123!' });
    expect(adminLogin.status).toBe(200);

    const revLogin = await reviewerAgent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', reviewerCsrfToken)
      .send({ email: 'reviewer_test@example.com', password: 'Password123!' });
    expect(revLogin.status).toBe(200);

    const userReg = await userAgent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', userCsrfToken)
      .send({ name: 'Regular User', email: 'regular_user@example.com', password: 'Password123!' });

    // Create completed job for feedback
    const job = await Job.create({
      userId: userReg.body.data.id,
      source: 'text',
      subject: 'Prize Notification',
      body: 'You have won a free lottery prize!',
      preview: 'You have won...',
      language: 'en',
      status: 'completed',
      result: {
        label: 'spam',
        probability: 0.95,
        linkSummary: 'none_found',
        links: [],
        explanation: { method: 'test', features: [] },
      },
    });
    completedJobId = String(job._id);
  });

  it('submits user feedback on a completed job', async () => {
    const res = await userAgent
      .post(`/api/v1/jobs/${completedJobId}/feedback`)
      .set('x-csrf-token', userCsrfToken)
      .send({
        correctLabel: 'not_spam',
        comment: 'This was an internal test announcement, not spam.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');
  });

  it('reviewer views review queue and makes a decision', async () => {
    const queueRes = await reviewerAgent.get('/api/v1/review/queue');
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.data.length).toBeGreaterThan(0);

    const feedbackId = queueRes.body.data[0].id;

    // Approve feedback
    const decisionRes = await reviewerAgent
      .post(`/api/v1/review/${feedbackId}/decision`)
      .set('x-csrf-token', reviewerCsrfToken)
      .send({
        decision: 'approve',
        finalLabel: 'not_spam',
        note: 'Verified internal test message.',
      });

    expect(decisionRes.status).toBe(200);
    expect(decisionRes.body.data.status).toBe('approved');
    expect(decisionRes.body.data.finalLabel).toBe('not_spam');
  });

  it('retrieves review stats', async () => {
    const res = await reviewerAgent.get('/api/v1/review/stats');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('approved');
    expect(res.body.data.approved).toBeGreaterThan(0);
  });

  it('admin lists models from registry', async () => {
    const res = await adminAgent.get('/api/v1/admin/models');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].version).toBe('stub-1');
  });

  it('rejects deployment of candidate that failed evaluation (422)', async () => {
    await Model.create({
      version: 'candidate-fail-1',
      status: 'candidate',
      evaluation: { passed: false, rules: [] },
    });

    const res = await adminAgent
      .post('/api/v1/admin/models/candidate-fail-1/deploy')
      .set('x-csrf-token', adminCsrfToken);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('EVALUATION_NOT_PASSED');
  });

  it('blocks regular user from accessing admin endpoints (403)', async () => {
    const res = await userAgent.get('/api/v1/admin/models');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
