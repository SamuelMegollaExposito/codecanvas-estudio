import type { FastifyPluginAsync } from 'fastify';
import { requireViewer } from '../../plugins/auth';
import {
  createSnippetSchema,
  idParamsSchema,
  listSnippetsQuerySchema,
  updateSnippetSchema,
  versionParamsSchema,
} from './snippet.schemas';
import type { SnippetService } from './snippet.service';

/**
 * @description HTTP adapter for {@link SnippetService}. Mounted at `/api/snippets`.
 *
 * | Method | Path                                   | Auth     | Description                     |
 * |--------|----------------------------------------|----------|---------------------------------|
 * | GET    | /                                      | optional | Feeds (explore/trending/following) |
 * | POST   | /                                      | required | Create snippet or component     |
 * | GET    | /:id                                   | optional | Snippet detail                  |
 * | PATCH  | /:id                                   | owner    | Update (creates a version)      |
 * | DELETE | /:id                                   | owner    | Delete                          |
 * | GET    | /:id/versions                          | optional | Version history                 |
 * | GET    | /:id/versions/:version                 | optional | One snapshot                    |
 * | POST   | /:id/versions/:version/restore         | owner    | Restore as new version          |
 * | POST   | /:id/fork                              | required | Transactional fork              |
 * | GET    | /:id/download                          | optional | Download as a real file         |
 */
export const snippetRoutes: FastifyPluginAsync<{ service: SnippetService }> = async (
  app,
  { service },
) => {
  app.get('/', { preHandler: app.optionalAuth }, async (request) => {
    return service.list(listSnippetsQuerySchema.parse(request.query), request.viewerId);
  });

  app.post('/', { preHandler: app.authenticate }, async (request, reply) => {
    const snippet = await service.create(
      requireViewer(request),
      createSnippetSchema.parse(request.body),
    );
    return reply.status(201).send(snippet);
  });

  app.get('/:id', { preHandler: app.optionalAuth }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.getById(id, request.viewerId);
  });

  app.patch('/:id', { preHandler: app.authenticate }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.update(id, requireViewer(request), updateSnippetSchema.parse(request.body));
  });

  app.delete('/:id', { preHandler: app.authenticate }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await service.remove(id, requireViewer(request));
    return reply.status(204).send();
  });

  app.get('/:id/versions', { preHandler: app.optionalAuth }, async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return service.listVersions(id, request.viewerId);
  });

  app.get('/:id/versions/:version', { preHandler: app.optionalAuth }, async (request) => {
    const { id, version } = versionParamsSchema.parse(request.params);
    return service.getVersion(id, version, request.viewerId);
  });

  app.post('/:id/versions/:version/restore', { preHandler: app.authenticate }, async (request) => {
    const { id, version } = versionParamsSchema.parse(request.params);
    return service.restoreVersion(id, version, requireViewer(request));
  });

  app.post('/:id/fork', { preHandler: app.authenticate }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    return reply.status(201).send(await service.fork(id, requireViewer(request)));
  });

  app.get('/:id/download', { preHandler: app.optionalAuth }, async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    const file = await service.download(id, request.viewerId);
    return reply
      .header('Content-Type', file.contentType)
      .header('Content-Disposition', `attachment; filename="${file.fileName}"`)
      .header('X-Content-Type-Options', 'nosniff')
      .send(file.content);
  });
};
