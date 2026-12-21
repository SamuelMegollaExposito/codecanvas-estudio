import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cacheKeys } from '../../src/infrastructure/cache/cache-store';
import { codeSnippet, createSnippet } from '../helpers/fixtures';
import {
  createTestContext,
  hasTestDb,
  registerUser,
  resetDatabase,
  type TestContext,
} from '../helpers/test-app';

describe.skipIf(!hasTestDb)(
  'Social layer: likes, comments, follows, feeds, collections, cache',
  () => {
    let ctx: TestContext;
    let ana: Awaited<ReturnType<typeof registerUser>>;
    let ben: Awaited<ReturnType<typeof registerUser>>;
    let snippetId: string;

    beforeAll(async () => {
      ctx = await createTestContext();
      await resetDatabase(ctx.prisma);
      ana = await registerUser(ctx, 'ana');
      ben = await registerUser(ctx, 'ben');
      snippetId = (await createSnippet(ctx, ana.auth, codeSnippet({ title: 'Popular' }))).id;
    });
    afterAll(async () => ctx?.close());

    it('likes are idempotent and keep the counter consistent', async () => {
      await ctx.http
        .post(`/api/snippets/${snippetId}/like`)
        .set(ben.auth)
        .expect(200, { liked: true, likeCount: 1 });
      await ctx.http
        .post(`/api/snippets/${snippetId}/like`)
        .set(ben.auth)
        .expect(200, { liked: true, likeCount: 1 });
      const view = await ctx.http.get(`/api/snippets/${snippetId}`).set(ben.auth).expect(200);
      expect(view.body.likedByMe).toBe(true);
      await ctx.http
        .delete(`/api/snippets/${snippetId}/like`)
        .set(ben.auth)
        .expect(200, { liked: false, likeCount: 0 });
      await ctx.http
        .delete(`/api/snippets/${snippetId}/like`)
        .set(ben.auth)
        .expect(200, { liked: false, likeCount: 0 });
    });

    it('comments: create, list, moderate', async () => {
      const c = await ctx.http
        .post(`/api/snippets/${snippetId}/comments`)
        .set(ben.auth)
        .send({ body: '  Great snippet!  ' })
        .expect(201);
      expect(c.body).toMatchObject({ body: 'Great snippet!', author: { username: 'ben' } });
      const list = await ctx.http.get(`/api/snippets/${snippetId}/comments`).expect(200);
      expect(list.body).toHaveLength(1);
      expect((await ctx.http.get(`/api/snippets/${snippetId}`)).body.commentCount).toBe(1);
      // The snippet owner (ana) can moderate ben's comment.
      await ctx.http.delete(`/api/comments/${c.body.id}`).set(ana.auth).expect(204);
      expect((await ctx.http.get(`/api/snippets/${snippetId}`)).body.commentCount).toBe(0);
    });

    it('follow / unfollow and the following feed', async () => {
      await ctx.http.get('/api/snippets?feed=following').expect(400);
      await ctx.http.post('/api/users/ana/follow').set(ana.auth).expect(400);
      await ctx.http
        .post('/api/users/ana/follow')
        .set(ben.auth)
        .expect(200, { following: true, followers: 1 });

      const feed = await ctx.http.get('/api/snippets?feed=following').set(ben.auth).expect(200);
      expect(feed.body.items.map((i: { id: string }) => i.id)).toContain(snippetId);

      const profile = await ctx.http.get('/api/users/ana').set(ben.auth).expect(200);
      expect(profile.body).toMatchObject({
        followedByMe: true,
        stats: { followers: 1, snippets: 1 },
      });
      expect(profile.body.languages).toEqual([{ language: 'cpp', count: 1 }]);

      const followers = await ctx.http.get('/api/users/ana/followers').expect(200);
      expect(followers.body.items[0].username).toBe('ben');

      await ctx.http
        .delete('/api/users/ana/follow')
        .set(ben.auth)
        .expect(200, { following: false, followers: 0 });
    });

    it('updates the profile and rejects javascript: links', async () => {
      await ctx.http
        .patch('/api/users/me')
        .set(ana.auth)
        .send({ websiteUrl: 'javascript:alert(1)' })
        .expect(400);
      const res = await ctx.http
        .patch('/api/users/me')
        .set(ana.auth)
        .send({ bio: 'Hello', githubUrl: 'https://github.com/ana' })
        .expect(200);
      expect(res.body).toMatchObject({ bio: 'Hello', githubUrl: 'https://github.com/ana' });
    });

    it('bookmarks into collections and reports which ones contain a snippet', async () => {
      const col = await ctx.http
        .post('/api/collections')
        .set(ben.auth)
        .send({ name: 'Favs' })
        .expect(201);
      await ctx.http.post('/api/collections').set(ben.auth).send({ name: 'Favs' }).expect(409);
      await ctx.http
        .post(`/api/collections/${col.body.id}/items`)
        .set(ben.auth)
        .send({ snippetId })
        .expect(201);
      await ctx.http
        .post(`/api/collections/${col.body.id}/items`)
        .set(ana.auth)
        .send({ snippetId })
        .expect(403);

      const mine = await ctx.http
        .get(`/api/me/collections?snippetId=${snippetId}`)
        .set(ben.auth)
        .expect(200);
      expect(mine.body[0]).toMatchObject({ name: 'Favs', itemCount: 1, containsSnippet: true });
      expect(
        (await ctx.http.get(`/api/snippets/${snippetId}`).set(ben.auth)).body.bookmarkedByMe,
      ).toBe(true);

      await ctx.http
        .delete(`/api/collections/${col.body.id}/items/${snippetId}`)
        .set(ben.auth)
        .expect(204);
    });

    it('caches trending pages and invalidates them on likes', async () => {
      await ctx.http.get('/api/snippets?feed=trending&limit=5').expect(200);
      const key = cacheKeys.trending(undefined, 5, 'all:all');
      expect(await ctx.cache.get(key)).not.toBeNull();

      await ctx.http.post(`/api/snippets/${snippetId}/like`).set(ben.auth).expect(200);
      expect(await ctx.cache.get(key)).toBeNull();
      const fresh = await ctx.http.get('/api/snippets?feed=trending&limit=5').expect(200);
      expect(fresh.body.items[0]).toMatchObject({ id: snippetId, likeCount: 1 });
    });

    it('exposes language metadata', async () => {
      const res = await ctx.http.get('/api/meta/languages').expect(200);
      expect(res.body[0]).toMatchObject({ id: 'cpp', label: 'C++', extension: 'cpp', count: 1 });
    });
  },
);
