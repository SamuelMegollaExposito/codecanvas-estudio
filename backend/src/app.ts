import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { PrismaClient } from '@prisma/client';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Env } from './config/env';
import type { CacheStore } from './infrastructure/cache/cache-store';
import { authRoutes } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { BcryptPasswordHasher } from './modules/auth/password-hasher';
import { authPlugin } from './plugins/auth';
import { errorHandler } from './shared/errors/error-handler';

/** Everything the HTTP layer needs from the outside world (composition root inputs). */
export interface AppDependencies {
  env: Env;
  prisma: PrismaClient;
  cache: CacheStore;
}

/**
 * @description Builds a fully configured Fastify instance **without** listening on a port.
 * Keeping construction separate from `listen()` lets Supertest drive the very same app in tests.
 *
 * @param deps - Infrastructure adapters (database, cache) and configuration.
 * @returns A ready-to-listen Fastify instance.
 */
export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const { env, prisma } = deps;

  const app = Fastify({
    logger:
      env.NODE_ENV === 'test'
        ? false
        : {
            level: env.LOG_LEVEL,
            transport:
              env.NODE_ENV === 'development' ? { target: 'pino-pretty', options: { singleLine: true } } : undefined,
          },
    bodyLimit: 512 * 1024, // 512 KB is plenty for a snippet and caps abuse.
  });

  await app.register(helmet, { contentSecurityPolicy: false }); // JSON API: CSP belongs to the frontend.
  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
  });
  await app.register(rateLimit, { global: false });
  await app.register(authPlugin, { secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN });
  app.setErrorHandler(errorHandler);

  // ---- Composition root: wire concrete adapters into use cases ----
  const authService = new AuthService(prisma, new BcryptPasswordHasher(), (payload) => app.jwt.sign(payload));

  app.get('/api/health', async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', service: 'codecanvas-api', time: new Date().toISOString() };
  });

  await app.register(authRoutes, { prefix: '/api/auth', service: authService });

  return app;
}
