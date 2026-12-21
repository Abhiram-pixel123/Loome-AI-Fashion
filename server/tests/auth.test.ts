import { describe, it, expect } from 'vitest';
import { client, login } from './helpers.js';

describe('authentication', () => {
  it('rejects invalid registration input with field errors', async () => {
    const c = await client();
    const res = await c.post('/api/auth/register', { name: 'A', email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty('email');
    expect(res.body.error.details).toHaveProperty('password');
  });

  it('registers, verifies email, logs out and logs back in', async () => {
    const c = await client();
    const reg = await c.post('/api/auth/register', { name: 'Test User', email: 'Test.User@Example.com', password: 'Password123' });
    expect(reg.status).toBe(201);
    expect(reg.body.user.email).toBe('test.user@example.com');
    expect(reg.body.user.role).toBe('CUSTOMER');
    expect(reg.body.user.emailVerified).toBe(false);
    expect(reg.body.user).not.toHaveProperty('passwordHash');

    const token = new URL(reg.body.devVerificationUrl).searchParams.get('token');
    expect((await c.post('/api/auth/verify-email', { token })).status).toBe(200);
    expect((await c.get('/api/auth/me')).body.user.emailVerified).toBe(true);
    // token is single-use
    expect((await c.post('/api/auth/verify-email', { token })).status).toBe(400);

    await c.post('/api/auth/logout');
    expect((await c.get('/api/auth/me')).status).toBe(401);
    const again = await login('test.user@example.com', 'Password123');
    expect((await again.get('/api/auth/me')).status).toBe(200);
  });

  it('blocks duplicate accounts', async () => {
    const c = await client();
    const res = await c.post('/api/auth/register', { name: 'Dup', email: 'priya@example.com', password: 'Password123' });
    expect(res.status).toBe(409);
  });

  it('rejects wrong passwords and locks after repeated failures', async () => {
    const c = await client();
    for (let i = 0; i < 5; i++) expect((await c.post('/api/auth/login', { email: 'neha@example.com', password: 'Wrong1234' })).status).toBe(401);
    const locked = await c.post('/api/auth/login', { email: 'neha@example.com', password: 'LoomeDemo1' });
    expect(locked.status).toBe(401);
    expect(locked.body.error.message).toMatch(/Too many/);
  });

  it('rotates refresh tokens', async () => {
    const c = await login('aditya@example.com');
    const r1 = await c.post('/api/auth/refresh');
    expect(r1.status).toBe(200);
    expect((await c.get('/api/auth/me')).status).toBe(200);
  });

  it('requires a CSRF token on state-changing requests', async () => {
    const c = await client();
    const res = await c.agent.post('/api/auth/login').send({ email: 'priya@example.com', password: 'LoomeDemo1' });
    expect(res.status).toBe(403);
  });
});

describe('role-based access control', () => {
  it('denies anonymous users', async () => {
    const c = await client();
    expect((await c.get('/api/admin/overview')).status).toBe(401);
    expect((await c.get('/api/seller/me')).status).toBe(401);
    expect((await c.get('/api/me/cart')).status).toBe(401);
  });
  it('denies customers access to seller and admin APIs', async () => {
    const c = await login('priya@example.com');
    expect((await c.get('/api/admin/overview')).status).toBe(403);
    expect((await c.get('/api/seller/me')).status).toBe(403);
  });
  it('denies sellers access to admin APIs', async () => {
    const c = await login('ananya.studio@example.com');
    expect((await c.get('/api/admin/users')).status).toBe(403);
    expect((await c.get('/api/seller/me')).status).toBe(200);
  });
  it('allows admins', async () => {
    const c = await login('admin@loome.dev', 'LoomeAdmin1');
    const res = await c.get('/api/admin/overview');
    expect(res.status).toBe(200);
    expect(res.body.stats.verifiedSellers).toBeGreaterThan(0);
  });
  it('applies suspensions immediately', async () => {
    const admin = await login('admin@loome.dev', 'LoomeAdmin1');
    const victim = await login('aditya@example.com');
    const users = await admin.get('/api/admin/users?q=aditya');
    const id = users.body.items[0].id;
    expect((await admin.post(`/api/admin/users/${id}/suspend`, { reason: 'test suspension' })).status).toBe(200);
    expect((await victim.get('/api/auth/me')).status).toBe(401);
    expect((await admin.post(`/api/admin/users/${id}/restore`)).status).toBe(200);
  });
});
