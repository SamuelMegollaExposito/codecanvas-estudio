import type { Prisma, PrismaClient, SnippetVersion } from '@prisma/client';
import { cursorArgs, toCursorPage, type CursorPage } from '../../shared/http/pagination';
import { snippetInclude, type SnippetRow } from './snippet.mapper';

/** Prisma client or the transactional client received inside `$transaction(async (tx) => ...)`. */
export type Db = PrismaClient | Prisma.TransactionClient;

/** Ordering strategies for feeds. `id` is always the final tie-breaker so ordering is total. */
export const FEED_ORDER = {
  recent: [{ createdAt: 'desc' }, { id: 'desc' }],
  trending: [{ likeCount: 'desc' }, { forkCount: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
} satisfies Record<string, Prisma.SnippetOrderByWithRelationInput[]>;

/** Content columns that are copied into every version snapshot. */
export interface SnippetContent {
  title: string;
  description: string;
  language: string;
  code: string;
  html: string;
  css: string;
  js: string;
}

/**
 * @description Data-access layer for snippets (Repository pattern). It is the only place that
 * knows how snippets are stored; services express *what* they need, not *how* to query it.
 * Every method accepts an optional `db` so it can run inside a caller's transaction.
 */
export class SnippetRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /** Finds a snippet with author and fork origin, or `null`. */
  findById(id: string, db: Db = this.prisma): Promise<SnippetRow | null> {
    return db.snippet.findUnique({ where: { id }, include: snippetInclude });
  }

  /**
   * Cursor-paginated list.
   * @param where - Prisma filter (visibility, author, language...).
   * @param orderBy - One of {@link FEED_ORDER}.
   * @param cursor - Id of the last row of the previous page.
   * @param limit - Page size.
   */
  async list(
    where: Prisma.SnippetWhereInput,
    orderBy: Prisma.SnippetOrderByWithRelationInput[],
    cursor: string | undefined,
    limit: number,
  ): Promise<CursorPage<SnippetRow>> {
    const rows = await this.prisma.snippet.findMany({
      where,
      orderBy,
      include: snippetInclude,
      ...cursorArgs(cursor, limit),
    });
    return toCursorPage(rows, limit);
  }

  /** Loads several snippets and returns them in the order of `ids` (used by search ranking). */
  async findManyOrdered(ids: string[]): Promise<SnippetRow[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.snippet.findMany({
      where: { id: { in: ids } },
      include: snippetInclude,
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id)).filter((r): r is SnippetRow => r !== undefined);
  }

  /**
   * Creates a snippet **and** its version 1 in a single nested write (one transaction).
   * @param data - Snippet columns.
   * @param message - Note stored with the first snapshot.
   */
  create(
    data: Prisma.SnippetUncheckedCreateInput & SnippetContent,
    message: string,
    db: Db = this.prisma,
  ): Promise<SnippetRow> {
    return db.snippet.create({
      data: {
        ...data,
        currentVersion: 1,
        versions: {
          create: {
            version: 1,
            message,
            authorId: data.authorId,
            ...pickContent(data),
          },
        },
      },
      include: snippetInclude,
    });
  }

  /** Lists the version history, newest first. */
  listVersions(snippetId: string): Promise<SnippetVersion[]> {
    return this.prisma.snippetVersion.findMany({
      where: { snippetId },
      orderBy: { version: 'desc' },
    });
  }

  findVersion(snippetId: string, version: number): Promise<SnippetVersion | null> {
    return this.prisma.snippetVersion.findUnique({
      where: { snippetId_version: { snippetId, version } },
    });
  }

  /** Ids of the given snippets liked by `userId` and bookmarked (present in any of their collections). */
  async viewerState(
    userId: string,
    snippetIds: string[],
  ): Promise<{ liked: Set<string>; bookmarked: Set<string> }> {
    if (snippetIds.length === 0) return { liked: new Set(), bookmarked: new Set() };
    const [likes, items] = await Promise.all([
      this.prisma.like.findMany({
        where: { userId, snippetId: { in: snippetIds } },
        select: { snippetId: true },
      }),
      this.prisma.collectionItem.findMany({
        where: { snippetId: { in: snippetIds }, collection: { ownerId: userId } },
        select: { snippetId: true },
      }),
    ]);
    return {
      liked: new Set(likes.map((l) => l.snippetId)),
      bookmarked: new Set(items.map((i) => i.snippetId)),
    };
  }

  /** Fire-and-forget view counter. Does not touch `updated_at` semantics of content. */
  async incrementViews(id: string): Promise<void> {
    await this.prisma.$executeRaw`UPDATE snippets SET view_count = view_count + 1 WHERE id = ${id}`;
  }

  /** Number of public snippets per language, most used first. */
  async languageStats(where: Prisma.SnippetWhereInput = { isPublic: true }) {
    const rows = await this.prisma.snippet.groupBy({
      by: ['language'],
      where,
      _count: { _all: true },
      orderBy: { _count: { language: 'desc' } },
    });
    return rows.map((r) => ({ language: r.language, count: r._count._all }));
  }
}

/** Extracts the versioned columns from a wider object. */
export function pickContent(s: SnippetContent): SnippetContent {
  return {
    title: s.title,
    description: s.description,
    language: s.language,
    code: s.code,
    html: s.html,
    css: s.css,
    js: s.js,
  };
}
