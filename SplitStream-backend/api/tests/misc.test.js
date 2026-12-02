import request from 'supertest';
import { testApp } from './setup.js';

describe('Public & Misc API', () => {
  it('GET /health returns 200 with api, db, queue keys', async () => {
    const res = await request(testApp).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('api', 'ok');
    expect(res.body).toHaveProperty('db', 'ok');
    expect(res.body).toHaveProperty('queue');
  });

  it('GET /config returns limits and parameters for UI validation', async () => {
    const res = await request(testApp).get('/api/v1/config');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('maxEmlMB');
    expect(res.body.data).toHaveProperty('maxCsvMB');
    expect(res.body.data).toHaveProperty('maxCsvRows');
    expect(res.body.data).toHaveProperty('supportedLanguages');
    expect(res.body.data.supportedLanguages).toEqual(['en', 'bn', 'hi']);
  });

  it('GET /batches/template returns CSV template', async () => {
    const res = await request(testApp).get('/api/v1/batches/template');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('subject,body');
  });
});
