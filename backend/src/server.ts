import { buildApp } from './app';
import { loadEnv } from './config/env';
import type { CacheStore } from './infrastructure/cache/cache-store';
import { MemoryCacheStore } from './infrastructure/cache/memory-cache-store';
import { RedisCacheStore } from './infrastructure/cache/redis-cache-store';
import { createPrismaClient } from './infrastructure/database/prisma';

/**
 * Process entry point: load config, create infrastructure, start listening and
 * register graceful shutdown so Docker `stop` closes DB/Redis connections cleanly.
 */
async function main(): Promise<void> {
  const env = loadEnv();
  const prisma = createPrismaClient();
  const cache: CacheStore = env.REDIS_URL
    ? new RedisCacheStore(env.REDIS_URL, (err) => console.error('[redis]', err))
    : new MemoryCacheStore();

  const app = await buildApp({ env, prisma, cache });

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info(`${signal} received, shutting down`);
    await app.close();
    await prisma.$disconnect();
    await cache.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
