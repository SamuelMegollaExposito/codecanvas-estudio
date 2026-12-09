import fastifyJwt from '@fastify/jwt';
import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { UnauthorizedError } from '../shared/errors/app-error';

/** Claims stored inside every access token. `sub` is the user id (JWT standard claim). */
export interface AccessTokenPayload {
  sub: string;
  username: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload;
    user: AccessTokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    /** preHandler that rejects the request with 401 when there is no valid token. */
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    /** preHandler that populates `request.user` when a valid token exists, otherwise continues anonymously. */
    optionalAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    /** Id of the authenticated user, or `null` for anonymous requests. */
    viewerId: string | null;
  }
}

export interface AuthPluginOptions {
  secret: string;
  expiresIn: string;
}

/**
 * @description Registers `@fastify/jwt` and two reusable guards.
 * Wrapped with `fastify-plugin` so the decorators are visible to sibling plugins
 * (Fastify encapsulates plugins by default).
 */
export const authPlugin = fp<AuthPluginOptions>(async (app, options) => {
  await app.register(fastifyJwt, {
    secret: options.secret,
    sign: { expiresIn: options.expiresIn },
  });

  app.decorateRequest('viewerId', null);

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      await request.jwtVerify();
      request.viewerId = request.user.sub;
    } catch {
      throw new UnauthorizedError('Missing or invalid access token');
    }
  });

  app.decorate('optionalAuth', async (request: FastifyRequest) => {
    if (!request.headers.authorization) return;
    try {
      await request.jwtVerify();
      request.viewerId = request.user.sub;
    } catch {
      // An expired token on a public endpoint should not break browsing: treat as anonymous.
      request.viewerId = null;
    }
  });
});

/**
 * Narrows `request.viewerId` after the `authenticate` guard ran.
 *
 * @param request - Current request.
 * @returns The authenticated user id.
 * @throws {UnauthorizedError} If the guard was not applied to the route.
 */
export function requireViewer(request: FastifyRequest): string {
  if (!request.viewerId) throw new UnauthorizedError();
  return request.viewerId;
}
