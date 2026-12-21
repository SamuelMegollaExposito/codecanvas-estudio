import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { codeSnippet, component, createSnippet } from '../helpers/fixtures';
import {
  createTestContext,
  hasTestDb,
  registerUser,
  resetDatabase,
  type TestContext,
} from '../helpers/test-app';

describe.skipIf(!hasTestDb)('Snippets API: CRUD, versioning and export', () => {
  let ctx: TestContext;
  let alice: Awaited<ReturnType<typeof registerUser>>;
  let bob: Awaited<ReturnType<typeof registerUser>>;

  beforeAll(async () => {
    ctx = await createTestContext();
    await resetDatabase(ctx.prisma);
    alice = await registerUser(ctx, 'alice');
    bob = await registerUser(ctx, 'bob');
  });
  afterAll(async () => ctx?.close());

  it('creates a snippet with version 1 and sanitised tags', async () => {
    const s = await createSnippet(
      ctx,
      alice.auth,
      codeSnippet({ tags: ['C++', 'cpp', 'Algorithms'] }),
    );
    expect(s).toMatchObject({
      currentVersion: 1,
      tags: ['c++', 'cpp', 'algorithms'],
      likedByMe: false,
    });
    const versions = await ctx.http.get(`/api/snippets/${s.id}/versions`).expect(200);
    expect(versions.body).toHaveLength(1);
    expect(versions.body[0]).toMatchObject({ version: 1, message: 'Initial version' });
  });

  it('forces language=html for components and validates empty content', async () => {
    const c = await createSnippet(ctx, alice.auth, component({ language: 'css' }));
    expect(c.language).toBe('html');
    const res = await ctx.http
      .post('/api/snippets')
      .set(alice.auth)
      .send(component({ html: '', css: ' ', js: '' }))
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires authentication to create', async () => {
    await ctx.http.post('/api/snippets').send(codeSnippet()).expect(401);
  });

  it('creates a new version only when versioned content changes', async () => {
    const s = await createSnippet(ctx, alice.auth);

    const tagsOnly = await ctx.http
      .patch(`/api/snippets/${s.id}`)
      .set(alice.auth)
      .send({ tags: ['x'] })
      .expect(200);
    expect(tagsOnly.body.currentVersion).toBe(1);

    const edited = await ctx.http
      .patch(`/api/snippets/${s.id}`)
      .set(alice.auth)
      .send({ code: 'int answer() { return 42; }', message: 'Return the answer' })
      .expect(200);
    expect(edited.body.currentVersion).toBe(2);

    const v2 = await ctx.http.get(`/api/snippets/${s.id}/versions/2`).expect(200);
    expect(v2.body).toMatchObject({
      code: 'int answer() { return 42; }',
      message: 'Return the answer',
    });
  });

  it('restores an old version as a new version (history is never rewritten)', async () => {
    const s = await createSnippet(ctx, alice.auth, codeSnippet({ code: 'v1 code' }));
    await ctx.http
      .patch(`/api/snippets/${s.id}`)
      .set(alice.auth)
      .send({ code: 'v2 code' })
      .expect(200);

    const restored = await ctx.http
      .post(`/api/snippets/${s.id}/versions/1/restore`)
      .set(alice.auth)
      .expect(200);
    expect(restored.body).toMatchObject({ code: 'v1 code', currentVersion: 3 });

    const history = await ctx.http.get(`/api/snippets/${s.id}/versions`).expect(200);
    expect(history.body.map((v: { version: number }) => v.version)).toEqual([3, 2, 1]);
    expect(history.body[0].message).toBe('Restored from v1');
  });

  it('serialises concurrent saves into consecutive versions', async () => {
    const s = await createSnippet(ctx, alice.auth);
    await Promise.all(
      [1, 2, 3].map((n) =>
        ctx.http
          .patch(`/api/snippets/${s.id}`)
          .set(alice.auth)
          .send({ code: `parallel ${n}` })
          .expect(200),
      ),
    );
    const history = await ctx.http.get(`/api/snippets/${s.id}/versions`).expect(200);
    expect(history.body.map((v: { version: number }) => v.version)).toEqual([4, 3, 2, 1]);
  });

  it('only lets the author edit or delete', async () => {
    const s = await createSnippet(ctx, alice.auth);
    await ctx.http
      .patch(`/api/snippets/${s.id}`)
      .set(bob.auth)
      .send({ title: 'Hacked' })
      .expect(403);
    await ctx.http.delete(`/api/snippets/${s.id}`).set(bob.auth).expect(403);
    await ctx.http.delete(`/api/snippets/${s.id}`).set(alice.auth).expect(204);
    await ctx.http.get(`/api/snippets/${s.id}`).expect(404);
  });

  it('hides private snippets from everybody but the author (404, not 403)', async () => {
    const s = await createSnippet(
      ctx,
      alice.auth,
      codeSnippet({ isPublic: false, title: 'Secret' }),
    );
    await ctx.http.get(`/api/snippets/${s.id}`).expect(404);
    await ctx.http.get(`/api/snippets/${s.id}`).set(bob.auth).expect(404);
    await ctx.http.get(`/api/snippets/${s.id}`).set(alice.auth).expect(200);
    const feed = await ctx.http.get('/api/snippets').expect(200);
    expect(feed.body.items.some((i: { id: string }) => i.id === s.id)).toBe(false);
  });

  it('downloads code with the right extension and components as one html file', async () => {
    const s = await createSnippet(
      ctx,
      alice.auth,
      codeSnippet({ title: 'Fast IO', code: 'int main(){}' }),
    );
    const file = await ctx.http.get(`/api/snippets/${s.id}/download`).expect(200);
    expect(file.headers['content-disposition']).toBe('attachment; filename="fast-io.cpp"');
    expect(file.text).toBe('int main(){}\n');

    const c = await createSnippet(ctx, alice.auth, component({ title: 'Glass Button' }));
    const html = await ctx.http.get(`/api/snippets/${c.id}/download`).expect(200);
    expect(html.headers['content-disposition']).toContain('glass-button.html');
    expect(html.text).toContain('<!DOCTYPE html>');
    expect(html.text).toContain('backdrop-filter');
  });

  it('paginates the explore feed with a cursor and no duplicates', async () => {
    const first = await ctx.http.get('/api/snippets?limit=3').expect(200);
    expect(first.body.items).toHaveLength(3);
    expect(first.body.nextCursor).toEqual(expect.any(String));
    const second = await ctx.http
      .get(`/api/snippets?limit=3&cursor=${first.body.nextCursor}`)
      .expect(200);
    const ids = [...first.body.items, ...second.body.items].map((i: { id: string }) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
