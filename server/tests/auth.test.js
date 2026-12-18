import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import { createUserWithRole } from './helpers.js';

describe('Authentication API', () => {
  const validUser = {
    name: 'Ananya Rao',
    email: 'ananya@example.com',
    password: 'Password123',
    phone: '+91-9876543210',
    area: 'Jayanagar',
    city: 'Bengaluru',
    state: 'Karnataka'
  };

  it('registers a valid citizen and sets HttpOnly cookie', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.user.role).toBe('CITIZEN');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
  });

  it('rejects privilege escalation attempt via unexpected role property on registration', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, role: 'ADMIN' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.status).toBe(409);
  });

  it('rejects invalid email and weak password', async () => {
    const badEmail = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'not-an-email' });
    expect(badEmail.status).toBe(400);

    const weakPass = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'other@example.com', password: 'weak' });
    expect(weakPass.status).toBe(400);
  });

  it('logs in successfully and rejects incorrect password', async () => {
    await createUserWithRole({
      email: 'login@example.com',
      password: 'Password123'
    });

    const okRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'Password123' });
    expect(okRes.status).toBe(200);
    expect(okRes.headers['set-cookie']).toBeDefined();

    const badRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'WrongPassword1' });
    expect(badRes.status).toBe(401);
  });

  it('blocks unauthorized requests to protected endpoints', async () => {
    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(401);

    const complaintsRes = await request(app).get('/api/complaints/my');
    expect(complaintsRes.status).toBe(401);
  });
});
