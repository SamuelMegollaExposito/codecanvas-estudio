import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { codeSnippet, component, createSnippet } from '../helpers/fixtures';
import {
  createTestContext,
  hasTestDb,
  registerUser,
  resetDatabase,
  type TestContext,
} from '../helpers/test-app';

describe.skipIf(!hasTestDb)('Full-text search (tsvector + GIN)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
    await resetDatabase(ctx.prisma);
    const u = await registerUser(ctx, 'searcher');
    await createSnippet(
      ctx,
      u.auth,
      component({ title: 'Neon Buttons Pack', description: 'Glowing buttons', tags: ['neon'] }),
    );
    await createSnippet(
      ctx,
      u.auth,
      component({ title: 'Glassmorphism Card', description: 'Frosted glass', tags: ['card'] }),
    );
    await createSnippet(
      ctx,
      u.auth,
      codeSnippet({
        title: 'Debounce hook',
        language: 'typescript',
        description: 'Delays values',
        code: 'export function useDebounce<T>(value: T) { return value; }',
      }),
    );
    await createSnippet(ctx, u.auth, codeSnippet({ title: 'Private neon', isPublic: false }));
  });
  afterAll(async () => ctx?.close());

  it('matches stemmed words in titles ("button" finds "Buttons")', async () => {
    const res = await ctx.http.get('/api/search?q=button').expect(200);
    expect(res.body.items.map((i: { title: string }) => i.title)).toContain('Neon Buttons Pack');
  });

  it('matches code identifiers and prefixes ("usedeb")', async () => {
    const res = await ctx.http.get('/api/search?q=usedeb').expect(200);
    expect(res.body.items[0].title).toBe('Debounce hook');
  });

  it('ranks title matches above code matches and excludes private snippets', async () => {
    const res = await ctx.http.get('/api/search?q=neon').expect(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({
      title: 'Neon Buttons Pack',
      rank: expect.any(Number),
    });
  });

  it('tolerates typos through trigram similarity', async () => {
    const res = await ctx.http.get('/api/search?q=glasmorphism').expect(200);
    expect(res.body.items[0]?.title).toBe('Glassmorphism Card');
  });

  it('combines text with kind and language filters', async () => {
    const res = await ctx.http.get('/api/search?q=debounce&kind=COMPONENT').expect(200);
    expect(res.body.total).toBe(0);
    const ts = await ctx.http.get('/api/search?q=debounce&language=typescript').expect(200);
    expect(ts.body.total).toBe(1);
  });

  it('survives hostile input', async () => {
    const res = await ctx.http
      .get(`/api/search?q=${encodeURIComponent("'); DROP TABLE snippets; -- & | !")}`)
      .expect(200);
    expect(res.body.items).toBeInstanceOf(Array);
    await ctx.http.get('/api/search?q=%20%20').expect(200, { query: '', total: 0, items: [] });
  });
});
