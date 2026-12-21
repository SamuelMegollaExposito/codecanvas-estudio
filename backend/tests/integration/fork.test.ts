import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CollectionService } from '../../src/modules/collections/collection.service';
import { SnippetRepository } from '../../src/modules/snippets/snippet.repository';
import { SnippetService } from '../../src/modules/snippets/snippet.service';
import { codeSnippet, component, createSnippet } from '../helpers/fixtures';
import {
  createTestContext,
  hasTestDb,
  registerUser,
  resetDatabase,
  type TestContext,
} from '../helpers/test-app';

describe.skipIf(!hasTestDb)('Transactional forks (ACID)', () => {
  let ctx: TestContext;
  let author: Awaited<ReturnType<typeof registerUser>>;
  let forker: Awaited<ReturnType<typeof registerUser>>;

  beforeAll(async () => {
    ctx = await createTestContext();
    await resetDatabase(ctx.prisma);
    author = await registerUser(ctx, 'author');
    forker = await registerUser(ctx, 'forker');
  });
  afterAll(async () => ctx?.close());

  it('forks a snippet: copy + version 1 + origin reference + counter', async () => {
    const original = await createSnippet(ctx, author.auth, codeSnippet({ code: 'original' }));
    await ctx.http
      .patch(`/api/snippets/${original.id}`)
      .set(author.auth)
      .send({ code: 'improved' })
      .expect(200);

    const fork = await ctx.http
      .post(`/api/snippets/${original.id}/fork`)
      .set(forker.auth)
      .expect(201);
    expect(fork.body).toMatchObject({
      code: 'improved',
      currentVersion: 1,
      author: { username: 'forker' },
      forkedFrom: { id: original.id, author: { username: 'author' } },
    });

    const versions = await ctx.http.get(`/api/snippets/${fork.body.id}/versions`).expect(200);
    expect(versions.body[0].message).toBe('Forked from @author/Binary search in C++ (v2)');

    const after = await ctx.http.get(`/api/snippets/${original.id}`).expect(200);
    expect(after.body.forkCount).toBe(1);
  });

  it('cannot fork a private snippet of someone else', async () => {
    const secret = await createSnippet(ctx, author.auth, codeSnippet({ isPublic: false }));
    await ctx.http.post(`/api/snippets/${secret.id}/fork`).set(forker.auth).expect(404);
  });

  it('forks a collection shallowly (same snippets) with a unique name', async () => {
    const a = await createSnippet(ctx, author.auth, component({ title: 'A' }));
    const b = await createSnippet(ctx, author.auth, component({ title: 'B' }));
    const col = await ctx.http
      .post('/api/collections')
      .set(author.auth)
      .send({ name: 'UI Kit' })
      .expect(201);
    for (const s of [a, b]) {
      await ctx.http
        .post(`/api/collections/${col.body.id}/items`)
        .set(author.auth)
        .send({ snippetId: s.id })
        .expect(201);
    }

    const f1 = await ctx.http
      .post(`/api/collections/${col.body.id}/fork`)
      .set(forker.auth)
      .expect(201);
    const f2 = await ctx.http
      .post(`/api/collections/${col.body.id}/fork`)
      .set(forker.auth)
      .expect(201);
    expect(f1.body).toMatchObject({
      name: 'UI Kit (fork)',
      itemCount: 2,
      forkedFrom: { id: col.body.id },
    });
    expect(f2.body.name).toBe('UI Kit (fork) 2');

    const detail = await ctx.http.get(`/api/collections/${f1.body.id}`).expect(200);
    expect(detail.body.items.map((i: { id: string }) => i.id).sort()).toEqual([a.id, b.id].sort());
  });

  it('forks a collection deeply: every snippet is cloned to the new owner', async () => {
    const s = await createSnippet(ctx, author.auth, codeSnippet({ title: 'Deep one' }));
    const col = await ctx.http
      .post('/api/collections')
      .set(author.auth)
      .send({ name: 'Deep' })
      .expect(201);
    await ctx.http
      .post(`/api/collections/${col.body.id}/items`)
      .set(author.auth)
      .send({ snippetId: s.id })
      .expect(201);

    const fork = await ctx.http
      .post(`/api/collections/${col.body.id}/fork?deep=true`)
      .set(forker.auth)
      .expect(201);
    const detail = await ctx.http.get(`/api/collections/${fork.body.id}`).expect(200);
    expect(detail.body.items).toHaveLength(1);
    expect(detail.body.items[0]).toMatchObject({
      author: { username: 'forker' },
      forkedFrom: { id: s.id },
    });
  });

  it('rolls back everything when one step of a deep fork fails', async () => {
    const s1 = await createSnippet(ctx, author.auth, codeSnippet({ title: 'R1' }));
    const s2 = await createSnippet(ctx, author.auth, codeSnippet({ title: 'R2' }));
    const col = await ctx.http
      .post('/api/collections')
      .set(author.auth)
      .send({ name: 'Rollback' })
      .expect(201);
    for (const s of [s1, s2]) {
      await ctx.http
        .post(`/api/collections/${col.body.id}/items`)
        .set(author.auth)
        .send({ snippetId: s.id })
        .expect(201);
    }

    // Same services as production, but the 2nd snippet fork explodes mid-transaction.
    const snippets = new SnippetService(ctx.prisma, new SnippetRepository(ctx.prisma), ctx.cache);
    const realFork = snippets.fork.bind(snippets);
    let calls = 0;
    vi.spyOn(snippets, 'fork').mockImplementation(async (...args) => {
      if (++calls === 2) throw new Error('Simulated crash');
      return realFork(...args);
    });
    const collections = new CollectionService(ctx.prisma, snippets);

    const before = await ctx.prisma.snippet.count();
    await expect(collections.fork(col.body.id, forker.id, true)).rejects.toThrow('Simulated crash');

    expect(await ctx.prisma.snippet.count()).toBe(before); // the 1st fork was rolled back too
    expect(
      await ctx.prisma.collection.count({ where: { name: { startsWith: 'Rollback (fork)' } } }),
    ).toBe(0);
    const counters = await ctx.prisma.snippet.findMany({ where: { id: { in: [s1.id, s2.id] } } });
    expect(counters.every((c) => c.forkCount === 0)).toBe(true);
  });
});
