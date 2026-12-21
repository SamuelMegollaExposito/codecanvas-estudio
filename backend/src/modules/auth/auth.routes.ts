import type { FastifyPluginAsync } from 'fastify';
import { requireViewer } from '../../plugins/auth';
import { loginSchema, registerSchema } from './auth.schemas';
import type { AuthService } from './auth.service';

/**
 * @description HTTP adapter for {@link AuthService}. Controllers stay thin:
 * validate input with Zod → call the use case → send the DTO.
 *
 * Endpoints:
 *  - `POST /api/auth/register` → 201 `{ token, user }`
 *  - `POST /api/auth/login`    → 200 `{ token, user }`
 *  - `GET  /api/auth/me`       → 200 current user (requires Bearer token)
 */
export const authRoutes: FastifyPluginAsync<{ service: AuthService }> = async (
  app,
  { service },
) => {
  // Stricter rate limit on credential endpoints to slow down brute-force attempts.
  const authRateLimit = { rateLimit: { max: 20, timeWindow: '1 minute' } };

  app.post('/register', { config: authRateLimit }, async (request, reply) => {
    const input = registerSchema.parse(request.body);
    return reply.status(201).send(await service.register(input));
  });

  app.post('/login', { config: authRateLimit }, async (request) => {
    const input = loginSchema.parse(request.body);
    return service.login(input);
  });

  app.get('/me', { preHandler: app.authenticate }, async (request) => {
    return service.me(requireViewer(request));
  });
};
