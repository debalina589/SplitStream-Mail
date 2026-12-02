import request from 'supertest';
import { testApp } from './setup.js';

describe('Auth & Session API', () => {
  let agent;
  let csrfToken;
  let csrfCookie;

  beforeEach(async () => {
    agent = request.agent(testApp);
    const csrfRes = await agent.get('/api/v1/auth/csrf');
    expect(csrfRes.status).toBe(200);
    csrfToken = csrfRes.body.data.token;
    csrfCookie = csrfRes.headers['set-cookie'];
  });

  it('registers a new user successfully', async () => {
    const res = await agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Test User',
        email: 'testuser@example.com',
        password: 'ValidPassword123!',
      });

    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data.email).toBe('testuser@example.com');
    expect(res.body.data.role).toBe('user');
  });

  it('rejects registration with duplicate email', async () => {
    const res = await agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Test Duplicate',
        email: 'testuser@example.com',
        password: 'ValidPassword123!',
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects weak password on registration', async () => {
    const res = await agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrfToken)
      .send({
        name: 'Weak Pass',
        email: 'weak@example.com',
        password: 'short',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in an existing user', async () => {
    const res = await agent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', csrfToken)
      .send({
        email: 'testuser@example.com',
        password: 'ValidPassword123!',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('testuser@example.com');
  });

  it('rejects wrong password with INVALID_CREDENTIALS', async () => {
    const res = await agent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', csrfToken)
      .send({
        email: 'testuser@example.com',
        password: 'WrongPassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns current user session via GET /auth/me', async () => {
    // Log in
    await agent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', csrfToken)
      .send({
        email: 'testuser@example.com',
        password: 'ValidPassword123!',
      });

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('testuser@example.com');
  });

  it('rejects mutating call without CSRF token', async () => {
    const res = await agent.post('/api/v1/auth/register').send({
      name: 'No Csrf',
      email: 'nocsrf@example.com',
      password: 'ValidPassword123!',
    });

    expect(res.status).toBe(403);
  });
});
