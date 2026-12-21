import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, hasTestDb, resetDatabase, type TestContext } from '../helpers/test-app';

describe.skipIf(!hasTestDb)('Auth API', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
    await resetDatabase(ctx.prisma);
  });
  afterAll(async () => ctx?.close());

  it('GET /api/health reports ok', async () => {
    const res = await ctx.http.get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('registers a user and never leaks the password hash', async () => {
    const res = await ctx.http
      .post('/api/auth/register')
      .send({ username: 'Ada_Dev', email: 'ADA@test.dev', password: 'supersecret' })
      .expect(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ username: 'ada_dev', displayName: 'ada_dev' });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('rejects duplicated usernames with 409', async () => {
    const res = await ctx.http
      .post('/api/auth/register')
      .send({ username: 'ada_dev', email: 'other@test.dev', password: 'supersecret' })
      .expect(409);
    expect(res.body.error.details).toEqual({ field: 'username' });
  });

  it('validates the payload with Zod (400)', async () => {
    const res = await ctx.http
      .post('/api/auth/register')
      .send({ username: 'x', password: '1' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in with email or username', async () => {
    await ctx.http
      .post('/api/auth/login')
      .send({ identifier: 'ada@test.dev', password: 'supersecret' })
      .expect(200);
    const res = await ctx.http
      .post('/api/auth/login')
      .send({ identifier: 'ada_dev', password: 'supersecret' })
      .expect(200);
    const me = await ctx.http
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${res.body.token}`)
      .expect(200);
    expect(me.body.email).toBe('ada@test.dev');
  });

  it('returns a generic 401 on wrong credentials', async () => {
    const res = await ctx.http
      .post('/api/auth/login')
      .send({ identifier: 'ada_dev', password: 'nope' })
      .expect(401);
    expect(res.body.error.message).toBe('Invalid credentials');
  });

  it('protects /me', async () => {
    await ctx.http.get('/api/auth/me').expect(401);
    await ctx.http.get('/api/auth/me').set('Authorization', 'Bearer invalid.token').expect(401);
  });
});
