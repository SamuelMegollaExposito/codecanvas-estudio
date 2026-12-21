import type { FastifyPluginAsync } from 'fastify';
import { LANGUAGES } from '../snippets/languages';
import type { SnippetService } from '../snippets/snippet.service';

/**
 * Metadata used by the UI. Mounted at `/api/meta`.
 *  - `GET /languages` supported languages with their public snippet count (cached in Redis).
 */
export const metaRoutes: FastifyPluginAsync<{ snippets: SnippetService }> = async (
  app,
  { snippets },
) => {
  app.get('/languages', async () => {
    const counts = new Map((await snippets.languageStats()).map((s) => [s.language, s.count]));
    return Object.entries(LANGUAGES)
      .map(([id, meta]) => ({
        id,
        label: meta.label,
        extension: meta.extension,
        count: counts.get(id) ?? 0,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  });
};
