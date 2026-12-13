import { z } from 'zod';
import { LANGUAGE_IDS } from '../snippets/languages';
import { toSnippetDto, type SnippetViewDto } from '../snippets/snippet.mapper';
import type { SnippetRepository } from '../snippets/snippet.repository';
import type { SnippetService } from '../snippets/snippet.service';
import { buildPrefixTsQuery } from './search.query';
import type { SearchRepository } from './search.repository';

/** Query of `GET /api/search`. */
export const searchQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  kind: z.enum(['SNIPPET', 'COMPONENT']).optional(),
  language: z.enum(LANGUAGE_IDS).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(1000).default(0),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

export interface SearchResult {
  query: string;
  total: number;
  items: Array<SnippetViewDto & { rank: number }>;
}

/**
 * @description Full-text search use case: sanitise the text into a tsquery, ask the repository for
 * ranked ids, then hydrate them into regular snippet DTOs (same shape as feeds, so the frontend
 * reuses its cards).
 */
export class SearchService {
  constructor(
    private readonly searchRepo: SearchRepository,
    private readonly snippetRepo: SnippetRepository,
    private readonly snippets: SnippetService,
  ) {}

  /**
   * @param params - Validated query string.
   * @param viewerId - Used for like/bookmark flags.
   * @returns Ranked results with the total count for pagination.
   */
  async search(params: SearchQuery, viewerId: string | null): Promise<SearchResult> {
    const tsQuery = buildPrefixTsQuery(params.q);
    if (!tsQuery) return { query: params.q, total: 0, items: [] };

    const { ids, total } = await this.searchRepo.search(
      tsQuery,
      params.q,
      { kind: params.kind, language: params.language },
      params.limit,
      params.offset,
    );
    const rows = await this.snippetRepo.findManyOrdered(ids.map((r) => r.id));
    const views = await this.snippets.withViewerState(rows.map(toSnippetDto), viewerId);
    const rankById = new Map(ids.map((r) => [r.id, r.rank]));
    return {
      query: params.q,
      total,
      items: views.map((v) => ({ ...v, rank: Number((rankById.get(v.id) ?? 0).toFixed(4)) })),
    };
  }
}
