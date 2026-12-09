import { PrismaClient } from '@prisma/client';

/**
 * Creates the single PrismaClient used by the whole process.
 * PrismaClient keeps its own connection pool, so creating more than one per process
 * would waste connections; the instance is injected into repositories instead of imported.
 *
 * @param databaseUrl - Connection string, overrides `DATABASE_URL` when provided (tests).
 * @returns A lazily-connecting Prisma client.
 */
export function createPrismaClient(databaseUrl?: string): PrismaClient {
  return new PrismaClient({
    datasources: databaseUrl ? { db: { url: databaseUrl } } : undefined,
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}
