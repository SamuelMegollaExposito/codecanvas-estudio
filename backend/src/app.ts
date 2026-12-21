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
import { collectionRoutes } from './modules/collections/collection.routes';
import { CollectionService } from './modules/collections/collection.service';
import { metaRoutes } from './modules/meta/meta.routes';
import { SearchRepository } from './modules/search/search.repository';
import { searchRoutes } from './modules/search/search.routes';
import { SearchService } from './modules/search/search.service';
import { SnippetRepository } from './modules/snippets/snippet.repository';
import { snippetRoutes } from './modules/snippets/snippet.routes';
import { SnippetService } from './modules/snippets/snippet.service';
import { socialRoutes } from './modules/social/social.routes';
import { SocialService } from './modules/social/social.service';
import { userRoutes } from './modules/users/user.routes';
import { UserService } from './modules/users/user.service';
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
  const { env, prisma, cache } = deps;

  const app = Fastify({
    logger:
      env.NODE_ENV === 'test'
        ? false
        : {
            level: env.LOG_LEVEL,
            transport:
              env.NODE_ENV === 'development'
                ? { target: 'pino-pretty', options: { singleLine: true } }
                : undefined,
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

  // ---- Composition root: the only place that knows concrete classes ----
  // Repositories receive Prisma, services receive repositories/ports, routes receive services.
  const snippetRepository = new SnippetRepository(prisma);
  const authService = new AuthService(prisma, new BcryptPasswordHasher(), (payload) =>
    app.jwt.sign(payload),
  );
  const snippetService = new SnippetService(prisma, snippetRepository, cache);
  const searchService = new SearchService(
    new SearchRepository(prisma),
    snippetRepository,
    snippetService,
  );
  const socialService = new SocialService(prisma, snippetService);
  const userService = new UserService(prisma);
  const collectionService = new CollectionService(prisma, snippetService);

  // Health checks run every few seconds: keep them out of the info logs.
  app.get('/api/health', { logLevel: 'warn' }, async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', service: 'codecanvas-api', time: new Date().toISOString() };
  });

  await app.register(authRoutes, { prefix: '/api/auth', service: authService });
  await app.register(snippetRoutes, { prefix: '/api/snippets', service: snippetService });
  await app.register(searchRoutes, { prefix: '/api/search', service: searchService });
  await app.register(socialRoutes, { prefix: '/api', service: socialService });
  await app.register(collectionRoutes, { prefix: '/api/collections', service: collectionService });
  await app.register(userRoutes, {
    prefix: '/api',
    users: userService,
    snippets: snippetService,
    collections: collectionService,
  });
  await app.register(metaRoutes, { prefix: '/api/meta', snippets: snippetService });

  return app;
}
