import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireViewer } from '../../plugins/auth';
import { idParamsSchema } from '../snippets/snippet.schemas';
import {
  addItemSchema,
  createCollectionSchema,
  forkCollectionQuerySchema,
  updateCollectionSchema,
  type CollectionService,
} from './collection.service';

/**
 * Collections. Mounted at `/api/collections`.
 *  - `POST   /`                       create
 *  - `GET    /:id`                    detail with snippets
 *  - `PATCH  /:id` · `DELETE /:id`    owner only
 *  - `POST   /:id/items`              bookmark a snippet `{ snippetId }`
 *  - `DELETE /:id/items/:snippetId`   remove bookmark
 *  - `POST   /:id/fork?deep=true`     transactional fork
 */
export const collectionRoutes: FastifyPluginAsync<{ service: CollectionService }> = async (
  app,
  { service },
) => {
  app.post('/', { preHandler: app.authenticate }, async (request, reply) => {
    const input = createCollectionSchema.parse(request.body);
    return reply.status(201).send(await service.create(requireViewer(request), input));
  });

  app.get('/:id', { preHandler: app.optionalAuth }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.getById(id, request.viewerId);
  });

  app.patch('/:id', { preHandler: app.authenticate }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.update(id, requireViewer(request), updateCollectionSchema.parse(request.body));
  });

  app.delete('/:id', { preHandler: app.authenticate }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await service.remove(id, requireViewer(request));
    return reply.status(204).send();
  });

  app.post('/:id/items', { preHandler: app.authenticate }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const { snippetId } = addItemSchema.parse(request.body);
    return reply.status(201).send(await service.addItem(id, requireViewer(request), snippetId));
  });

  app.delete('/:id/items/:snippetId', { preHandler: app.authenticate }, async (request, reply) => {
    const { id, snippetId } = idParamsSchema
      .extend({ snippetId: z.string().min(1) })
      .parse(request.params);
    await service.removeItem(id, requireViewer(request), snippetId);
    return reply.status(204).send();
  });

  app.post('/:id/fork', { preHandler: app.authenticate }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const { deep } = forkCollectionQuerySchema.parse(request.query);
    return reply.status(201).send(await service.fork(id, requireViewer(request), deep));
  });
};
