import request from 'supertest';
import { testApp } from './setup.js';

describe('Batches & CSV API', () => {
  let agent;
  let csrfToken;

  beforeAll(async () => {
    agent = request.agent(testApp);
    const csrfRes = await agent.get('/api/v1/auth/csrf');
    csrfToken = csrfRes.body.data.token;

    await agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Batch Tester',
        email: 'batchuser@example.com',
        password: 'Password123!',
      });
  });

  it('creates a batch from a valid CSV buffer', async () => {
    const csvContent = `subject,body
"Invoice 101","Please pay invoice at http://192.168.1.1/pay immediately"
"Greetings","Hello, let us meet next Tuesday for lunch."
`;

    const res = await agent
      .post('/api/v1/batches')
      .set('x-csrf-token', csrfToken)
      .attach('file', Buffer.from(csvContent), 'emails.csv');

    expect(res.status).toBe(202);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.total).toBe(2);
    expect(res.body.data.status).toBe('processing');

    const batchId = res.body.data.id;
    const getRes = await agent.get(`/api/v1/batches/${batchId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.total).toBe(2);

    const jobsRes = await agent.get(`/api/v1/batches/${batchId}/jobs`);
    expect(jobsRes.status).toBe(200);
    expect(jobsRes.body.data.length).toBe(2);
  });

  it('rejects CSV with missing body column', async () => {
    const badCsv = `subject,notes
"Test","Missing body column"
`;

    const res = await agent
      .post('/api/v1/batches')
      .set('x-csrf-token', csrfToken)
      .attach('file', Buffer.from(badCsv), 'bad.csv');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CSV_INVALID');
  });

  it('exports batch results as CSV', async () => {
    const csvContent = `subject,body
"Export Test","Testing batch export endpoint"
`;
    const createRes = await agent
      .post('/api/v1/batches')
      .set('x-csrf-token', csrfToken)
      .attach('file', Buffer.from(csvContent), 'export_test.csv');

    const batchId = createRes.body.data.id;
    const exportRes = await agent.get(`/api/v1/batches/${batchId}/export`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.text).toContain('row_id,subject,label,probability,language,link_summary,status');
  });
});
