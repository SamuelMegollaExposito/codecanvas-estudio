import { Prisma, type PrismaClient, type SnippetKind } from '@prisma/client';

export interface SearchFilters {
  kind?: SnippetKind;
  language?: string;
}

export interface RankedId {
  id: string;
  rank: number;
}

/**
 * @description Raw-SQL access to PostgreSQL full-text search. Prisma's query builder cannot express
 * `@@`, `ts_rank_cd` or trigram operators, so we use `$queryRaw` with **tagged templates**:
 * every `${value}` becomes a bind parameter ($1, $2...), never string concatenation, so the
 * search box cannot be used for SQL injection.
 */
export class SearchRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Ranked search over public snippets.
   *
   * How it works:
   *  - `query`: the same prefix tsquery parsed with two configurations and OR-ed (`||`):
   *    `english` (stemmed: "buttons" → "button") and `simple` (exact identifiers like `usedebounce`).
   *  - `search_vector @@ query` uses the GIN index → no sequential scan on large tables.
   *  - `raw <% title` (pg_trgm word similarity) rescues typos and partial words ("glasmorph").
   *  - `ts_rank_cd` scores matches using the A/B/C weights written by the trigger; a title
   *    similarity bonus and a small popularity boost break ties.
   *
   * @param tsQuery - Output of `buildPrefixTsQuery`.
   * @param raw - Original text (for trigram similarity).
   * @param filters - Optional kind / language filters.
   * @param limit - Page size.
   * @param offset - Rows to skip (search pages are shallow, so OFFSET is acceptable here).
   * @returns Ranked ids and the total number of matches.
   */
  async search(
    tsQuery: string,
    raw: string,
    filters: SearchFilters,
    limit: number,
    offset: number,
  ): Promise<{ ids: RankedId[]; total: number }> {
    const kindFilter = filters.kind
      ? Prisma.sql`AND s.kind = ${filters.kind}::"SnippetKind"`
      : Prisma.empty;
    const languageFilter = filters.language
      ? Prisma.sql`AND s.language = ${filters.language}`
      : Prisma.empty;

    const base = Prisma.sql`
      FROM snippets s,
           LATERAL (SELECT to_tsquery('english', ${tsQuery}) || to_tsquery('simple', ${tsQuery}) AS query) q
      WHERE s.is_public = true
        AND (s.search_vector @@ q.query OR ${raw} <% s.title)
        ${kindFilter}
        ${languageFilter}`;

    const [rows, count] = await Promise.all([
      this.prisma.$queryRaw<RankedId[]>`
        SELECT s.id,
               (ts_rank_cd(s.search_vector, q.query, 32)
                 + word_similarity(${raw}, s.title) * 0.5
                 + ln(1 + s.like_count) * 0.05)::float8 AS rank
        ${base}
        ORDER BY rank DESC, s.like_count DESC, s.id
        LIMIT ${limit} OFFSET ${offset}`,
      this.prisma.$queryRaw<Array<{ total: bigint }>>`SELECT count(*) AS total ${base}`,
    ]);

    return { ids: rows, total: Number(count[0]?.total ?? 0) };
  }
}
