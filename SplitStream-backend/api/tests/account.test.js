import request from 'supertest';
import { testApp } from './setup.js';
import { User } from '../src/db/models/user.js';
import { Job } from '../src/db/models/job.js';

describe('Account & Privacy API', () => {
  let agent;
  let csrfToken;
  let userId;

  beforeAll(async () => {
    agent = request.agent(testApp);
    const csrfRes = await agent.get('/api/v1/auth/csrf');
    csrfToken = csrfRes.body.data.token;

    const regRes = await agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Account Tester',
        email: 'accounttester@example.com',
        password: 'Password123!',
      });
    userId = regRes.body.data.id;
  });

  it('updates profile name via PUT /account/profile', async () => {
    const res = await agent
      .put('/api/v1/account/profile')
      .set('x-csrf-token', csrfToken)
      .send({ name: 'Updated Name' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Updated Name');
  });

  it('returns account summary via GET /account/summary', async () => {
    const res = await agent.get('/api/v1/account/summary');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('jobsChecked');
    expect(res.body.data).toHaveProperty('feedbackSubmitted');
    expect(res.body.data).toHaveProperty('gmailConnected', false);
  });

  it('exports user data via GET /account/export', async () => {
    const res = await agent.get('/api/v1/account/export');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.email).toBe('accounttester@example.com');
  });

  it('deletes history via DELETE /account/data with confirm: DELETE', async () => {
    // Create a job first
    await agent
      .post('/api/v1/jobs')
      .set('x-csrf-token', csrfToken)
      .send({ subject: 'To be wiped', body: 'This job will be wiped' });

    const wipeRes = await agent
      .delete('/api/v1/account/data')
      .set('x-csrf-token', csrfToken)
      .send({ confirm: 'DELETE' });

    expect(wipeRes.status).toBe(204);

    const count = await Job.countDocuments({ userId });
    expect(count).toBe(0);
  });
});
