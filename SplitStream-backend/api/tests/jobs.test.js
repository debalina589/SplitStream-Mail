import request from 'supertest';
import { testApp } from './setup.js';
import { Job } from '../src/db/models/job.js';

describe('Jobs API', () => {
  let userAgent;
  let user2Agent;
  let csrfToken;
  let userId;
  let user2Id;

  beforeAll(async () => {
    userAgent = request.agent(testApp);
    const csrfRes = await userAgent.get('/api/v1/auth/csrf');
    csrfToken = csrfRes.body.data.token;

    const reg1 = await userAgent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Jobs User 1',
        email: 'jobsuser1@example.com',
        password: 'Password123!',
      });
    userId = reg1.body.data.id;

    user2Agent = request.agent(testApp);
    const csrf2Res = await user2Agent.get('/api/v1/auth/csrf');
    const csrf2Token = csrf2Res.body.data.token;
    const reg2 = await user2Agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrf2Token)
      .send({
        name: 'Jobs User 2',
        email: 'jobsuser2@example.com',
        password: 'Password123!',
      });
    user2Id = reg2.body.data.id;
  });

  it('creates a text job and detects Bengali language', async () => {
    const res = await userAgent
      .post('/api/v1/jobs')
      .set('x-csrf-token', csrfToken)
      .send({
        subject: 'জরুরী বিজ্ঞপ্তি',
        body: 'আপনার একাউন্টে নতুন নোটিফিকেশন এসেছে অনুগ্রহ করে দেখে নিন।',
      });

    expect(res.status).toBe(202);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.status).toBe('queued');

    const job = await Job.findById(res.body.data.id);
    expect(job.language).toBe('bn');
    expect(job.preview).toContain('আপনার');
  });

  it('rejects job creation with empty body', async () => {
    const res = await userAgent
      .post('/api/v1/jobs')
      .set('x-csrf-token', csrfToken)
      .send({
        subject: 'Test Empty',
        body: '   ',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces owner-scoping: user 2 cannot read user 1 job (404)', async () => {
    const createRes = await userAgent
      .post('/api/v1/jobs')
      .set('x-csrf-token', csrfToken)
      .send({
        subject: 'Private Email',
        body: 'This is a private message for user 1 only.',
      });

    const jobId = createRes.body.data.id;

    // User 1 can view
    const viewRes1 = await userAgent.get(`/api/v1/jobs/${jobId}`);
    expect(viewRes1.status).toBe(200);
    expect(viewRes1.body.data.id).toBe(jobId);

    // User 2 gets 404
    const viewRes2 = await user2Agent.get(`/api/v1/jobs/${jobId}`);
    expect(viewRes2.status).toBe(404);
  });

  it('lists jobs for the authenticated user only', async () => {
    const res = await userAgent.get('/api/v1/jobs?pageSize=10');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toHaveProperty('total');
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('deletes a job belonging to the user', async () => {
    const createRes = await userAgent
      .post('/api/v1/jobs')
      .set('x-csrf-token', csrfToken)
      .send({
        subject: 'To be deleted',
        body: 'Delete this email check record.',
      });

    const jobId = createRes.body.data.id;
    const delRes = await userAgent.delete(`/api/v1/jobs/${jobId}`).set('x-csrf-token', csrfToken);
    expect(delRes.status).toBe(204);

    const checkRes = await userAgent.get(`/api/v1/jobs/${jobId}`);
    expect(checkRes.status).toBe(404);
  });
});
