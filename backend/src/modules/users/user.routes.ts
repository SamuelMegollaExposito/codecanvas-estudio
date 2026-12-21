import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireViewer } from '../../plugins/auth';
import { cursorQuerySchema } from '../../shared/http/pagination';
import type { CollectionService } from '../collections/collection.service';
import type { SnippetService } from '../snippets/snippet.service';
import { updateProfileSchema, type UserService } from './user.service';

const usernameParams = z.object({ username: z.string().min(1).max(32) });

interface Deps {
  users: UserService;
  snippets: SnippetService;
  collections: CollectionService;
}

/**
 * Profiles and social graph. Mounted at `/api`.
 *  - `GET    /users/:username`              profile + stats
 *  - `PATCH  /users/me`                     edit own profile
 *  - `POST   /users/:username/follow`       follow (idempotent)
 *  - `DELETE /users/:username/follow`       unfollow (idempotent)
 *  - `GET    /users/:username/followers`    paginated
 *  - `GET    /users/:username/following`    paginated
 *  - `GET    /users/:username/snippets`     paginated
 *  - `GET    /users/:username/collections`  list
 *  - `GET    /me/collections?snippetId=`    own collections (+ "contains snippet" flag)
 */
export const userRoutes: FastifyPluginAsync<Deps> = async (
  app,
  { users, snippets, collections },
) => {
  // Registered before `/users/:username` so "me" is not captured as a username.
  app.patch('/users/me', { preHandler: app.authenticate }, async (request) => {
    return users.updateProfile(requireViewer(request), updateProfileSchema.parse(request.body));
  });

  app.get('/users/:username', { preHandler: app.optionalAuth }, async (request) => {
    const { username } = usernameParams.parse(request.params);
    return users.getProfile(username, request.viewerId);
  });

  app.post('/users/:username/follow', { preHandler: app.authenticate }, async (request) => {
    const { username } = usernameParams.parse(request.params);
    return users.follow(requireViewer(request), username);
  });

  app.delete('/users/:username/follow', { preHandler: app.authenticate }, async (request) => {
    const { username } = usernameParams.parse(request.params);
    return users.unfollow(requireViewer(request), username);
  });

  for (const direction of ['followers', 'following'] as const) {
    app.get(`/users/:username/${direction}`, async (request) => {
      const { username } = usernameParams.parse(request.params);
      const { cursor, limit } = cursorQuerySchema.parse(request.query);
      return users.listConnections(username, direction, cursor, limit);
    });
  }

  app.get('/users/:username/snippets', { preHandler: app.optionalAuth }, async (request) => {
    const { username } = usernameParams.parse(request.params);
    const { cursor, limit } = cursorQuerySchema.parse(request.query);
    const user = await users.requireUser(username);
    return snippets.listByAuthor(user.id, request.viewerId, cursor, limit);
  });

  app.get('/users/:username/collections', { preHandler: app.optionalAuth }, async (request) => {
    const { username } = usernameParams.parse(request.params);
    const user = await users.requireUser(username);
    return collections.listByOwner(user.id, request.viewerId);
  });

  app.get('/me/collections', { preHandler: app.authenticate }, async (request) => {
    const { snippetId } = z.object({ snippetId: z.string().optional() }).parse(request.query);
    return collections.listMine(requireViewer(request), snippetId);
  });
};
