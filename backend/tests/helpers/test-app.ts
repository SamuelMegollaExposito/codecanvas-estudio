import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import supertest from 'supertest';
import { buildApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import { MemoryCacheStore } from '../../src/infrastructure/cache/memory-cache-store';
import { createPrismaClient } from '../../src/infrastructure/database/prisma';

/** `true` when a test database is configured; integration suites use `describe.skipIf(!hasTestDb)`. */
export const hasTestDb = Boolean(process.env.TEST_DATABASE_URL);

export interface TestContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  cache: MemoryCacheStore;
  http: ReturnType<typeof supertest>;
  close: () => Promise<void>;
}

/**
 * Builds the real Fastify app wired to the test database and an in-memory cache.
 * Supertest talks to `app.server` directly: no port is opened.
 */
export async function createTestContext(): Promise<TestContext> {
  const url = process.env.TEST_DATABASE_URL as string;
  const env = loadEnv({
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_URL: url,
    JWT_SECRET: 'test-secret-with-enough-length',
    REDIS_URL: undefined,
  });
  const prisma = createPrismaClient(url);
  const cache = new MemoryCacheStore();
  const app = await buildApp({ env, prisma, cache });
  await app.ready();
  return {
    app,
    prisma,
    cache,
    http: supertest(app.server),
    close: async () => {
      await app.close();
      await prisma.$disconnect();
    },
  };
}

/** Empties every table so each suite starts from a known state. */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE collection_items, collections, comments, likes, snippet_versions, snippets, follows, users CASCADE',
  );
}

/**
 * Registers a user through the public API and returns its token and id.
 * Using the API (not Prisma) keeps tests honest about the real auth flow.
 */
export async function registerUser(
  ctx: TestContext,
  username: string,
): Promise<{ token: string; id: string; auth: { Authorization: string } }> {
  const res = await ctx.http
    .post('/api/auth/register')
    .send({ username, email: `${username}@test.dev`, password: 'password123' })
    .expect(201);
  return {
    token: res.body.token,
    id: res.body.user.id,
    auth: { Authorization: `Bearer ${res.body.token}` },
  };
}
