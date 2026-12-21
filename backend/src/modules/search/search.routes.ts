import type { FastifyPluginAsync } from 'fastify';
import { searchQuerySchema, type SearchService } from './search.service';

/**
 * `GET /api/search?q=&kind=&language=&limit=&offset=` — ranked full-text search.
 * Also used by the frontend command palette (with a small `limit`).
 */
export const searchRoutes: FastifyPluginAsync<{ service: SearchService }> = async (
  app,
  { service },
) => {
  app.get('/', { preHandler: app.optionalAuth }, async (request) => {
    return service.search(searchQuerySchema.parse(request.query), request.viewerId);
  });
};
