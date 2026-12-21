import type { FastifyPluginAsync } from 'fastify';
import { requireViewer } from '../../plugins/auth';
import { idParamsSchema } from '../snippets/snippet.schemas';
import { commentBodySchema, type SocialService } from './social.service';

/**
 * Likes and comments. Mounted at `/api`.
 *  - `POST   /snippets/:id/like`      like (idempotent)
 *  - `DELETE /snippets/:id/like`      unlike (idempotent)
 *  - `GET    /snippets/:id/comments`  list
 *  - `POST   /snippets/:id/comments`  create
 *  - `DELETE /comments/:id`           delete (author or snippet owner)
 */
export const socialRoutes: FastifyPluginAsync<{ service: SocialService }> = async (
  app,
  { service },
) => {
  app.post('/snippets/:id/like', { preHandler: app.authenticate }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.like(id, requireViewer(request));
  });

  app.delete('/snippets/:id/like', { preHandler: app.authenticate }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.unlike(id, requireViewer(request));
  });

  app.get('/snippets/:id/comments', { preHandler: app.optionalAuth }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.listComments(id, request.viewerId);
  });

  app.post(
    '/snippets/:id/comments',
    { preHandler: app.authenticate, config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { id } = idParamsSchema.parse(request.params);
      const { body } = commentBodySchema.parse(request.body);
      return reply.status(201).send(await service.addComment(id, requireViewer(request), body));
    },
  );

  app.delete('/comments/:id', { preHandler: app.authenticate }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await service.deleteComment(id, requireViewer(request));
    return reply.status(204).send();
  });
};
