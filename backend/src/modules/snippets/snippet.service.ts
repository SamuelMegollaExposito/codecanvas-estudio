import type { Prisma, PrismaClient } from '@prisma/client';
import { cacheKeys, remember, type CacheStore } from '../../infrastructure/cache/cache-store';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../shared/errors/app-error';
import type { CursorPage } from '../../shared/http/pagination';
import { sanitizeCode, sanitizePlainText, sanitizeTags } from '../../shared/security/sanitize';
import { fileNameFor } from './languages';
import {
  toSnippetDto,
  toVersionDto,
  type SnippetDto,
  type SnippetRow,
  type SnippetVersionDto,
  type SnippetViewDto,
} from './snippet.mapper';
import {
  FEED_ORDER,
  pickContent,
  type SnippetContent,
  type SnippetRepository,
} from './snippet.repository';
import type { CreateSnippetInput, ListSnippetsQuery, UpdateSnippetInput } from './snippet.schemas';

/** Seconds a single snippet stays in Redis. */
const SNIPPET_TTL = 120;
/** Seconds a trending page stays in Redis (popular, expensive to sort, tolerant to staleness). */
const TRENDING_TTL = 60;

/** Fields whose change produces a new version snapshot. */
const VERSIONED_FIELDS = ['title', 'description', 'language', 'code', 'html', 'css', 'js'] as const;

/** A downloadable file produced by {@link SnippetService.download}. */
export interface DownloadFile {
  fileName: string;
  contentType: string;
  content: string;
}

/**
 * @description Use cases of the snippet aggregate: CRUD, feeds, version history, restore,
 * transactional fork and file export. Caching is applied here (not in the controller) because
 * only the service knows which writes invalidate which reads.
 */
export class SnippetService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: SnippetRepository,
    private readonly cache: CacheStore,
  ) {}

  // ------------------------------------------------------------------ reads

  /**
   * Returns one snippet with the viewer's like/bookmark state.
   *
   * @param id - Snippet id.
   * @param viewerId - Authenticated user or `null`.
   * @returns Snippet DTO plus viewer flags.
   * @throws {NotFoundError} If it does not exist or is private and the viewer is not the author.
   */
  async getById(id: string, viewerId: string | null): Promise<SnippetViewDto> {
    const dto = await remember(this.cache, cacheKeys.snippet(id), SNIPPET_TTL, async () => {
      const row = await this.repo.findById(id);
      return row ? toSnippetDto(row) : null;
    });
    // Private snippets answer 404 (not 403) to avoid revealing that they exist.
    if (!dto || (!dto.isPublic && dto.author.id !== viewerId)) throw new NotFoundError('Snippet');

    void this.repo.incrementViews(id).catch(() => undefined);
    const [view] = await this.withViewerState([dto], viewerId);
    return view as SnippetViewDto;
  }

  /**
   * Cursor-paginated feeds.
   * - `explore`: newest public snippets.
   * - `trending`: most liked/forked (cached in Redis).
   * - `following`: newest snippets of the people the viewer follows.
   *
   * @throws {BadRequestError} When `following` is requested anonymously.
   */
  async list(
    query: ListSnippetsQuery,
    viewerId: string | null,
  ): Promise<CursorPage<SnippetViewDto>> {
    const where: Prisma.SnippetWhereInput = {
      isPublic: true,
      ...(query.kind ? { kind: query.kind } : {}),
      ...(query.language ? { language: query.language } : {}),
    };

    let page: CursorPage<SnippetDto>;
    if (query.feed === 'trending') {
      const filters = `${query.kind ?? 'all'}:${query.language ?? 'all'}`;
      page = await remember(
        this.cache,
        cacheKeys.trending(query.cursor, query.limit, filters),
        TRENDING_TTL,
        () => this.page(where, FEED_ORDER.trending, query),
      );
    } else if (query.feed === 'following') {
      if (!viewerId)
        throw new BadRequestError('Sign in to see the snippets of the people you follow');
      where.author = { followers: { some: { followerId: viewerId } } };
      page = await this.page(where, FEED_ORDER.recent, query);
    } else {
      page = await this.page(where, FEED_ORDER.recent, query);
    }
    return { items: await this.withViewerState(page.items, viewerId), nextCursor: page.nextCursor };
  }

  /** Snippets of one author; private ones only when the viewer is that author. */
  async listByAuthor(
    authorId: string,
    viewerId: string | null,
    cursor: string | undefined,
    limit: number,
  ): Promise<CursorPage<SnippetViewDto>> {
    const where: Prisma.SnippetWhereInput = {
      authorId,
      ...(authorId === viewerId ? {} : { isPublic: true }),
    };
    const page = await this.page(where, FEED_ORDER.recent, { cursor, limit });
    return { items: await this.withViewerState(page.items, viewerId), nextCursor: page.nextCursor };
  }

  /** Public language distribution (command palette, filters), cached 5 minutes. */
  languageStats(): Promise<Array<{ language: string; count: number }>> {
    return remember(this.cache, cacheKeys.languagesStats, 300, () => this.repo.languageStats());
  }

  // ------------------------------------------------------------------ writes

  /**
   * Creates a snippet and its first version snapshot.
   *
   * @param authorId - Authenticated user.
   * @param input - Validated payload.
   * @returns The created snippet.
   */
  async create(authorId: string, input: CreateSnippetInput): Promise<SnippetViewDto> {
    const content = this.cleanContent({
      ...input,
      // A component is always rendered as an HTML document.
      language: input.kind === 'COMPONENT' ? 'html' : input.language,
    });
    const row = await this.repo.create(
      {
        ...content,
        kind: input.kind,
        framework: input.framework ?? null,
        tags: sanitizeTags(input.tags),
        isPublic: input.isPublic,
        authorId,
      },
      'Initial version',
    );
    await this.invalidateFeeds();
    return { ...toSnippetDto(row), likedByMe: false, bookmarkedByMe: false };
  }

  /**
   * Updates a snippet. When a *versioned* field really changes, the counter is incremented and a
   * snapshot is stored, all inside one transaction. The `UPDATE ... current_version + 1` takes a
   * row lock, so two concurrent saves get versions n+1 and n+2 instead of colliding.
   *
   * @param id - Snippet id.
   * @param userId - Must be the author.
   * @param input - Partial payload with an optional version `message`.
   * @returns The updated snippet.
   * @throws {NotFoundError} Unknown snippet.
   * @throws {ForbiddenError} The user is not the author.
   */
  async update(id: string, userId: string, input: UpdateSnippetInput): Promise<SnippetViewDto> {
    const current = await this.requireOwned(id, userId);
    const next: SnippetContent = this.cleanContent({
      ...pickContent(current),
      ...stripUndefined(input),
    });
    if (current.kind === 'COMPONENT') next.language = 'html';
    const changed = VERSIONED_FIELDS.some((f) => next[f] !== current[f]);

    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.snippet.update({
        where: { id },
        data: {
          ...next,
          ...(input.framework !== undefined ? { framework: input.framework } : {}),
          ...(input.tags ? { tags: sanitizeTags(input.tags) } : {}),
          ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
          ...(changed ? { currentVersion: { increment: 1 } } : {}),
        },
      });
      if (changed) {
        await tx.snippetVersion.create({
          data: {
            snippetId: id,
            version: updated.currentVersion,
            authorId: userId,
            message:
              sanitizePlainText(input.message ?? '') || `Update to v${updated.currentVersion}`,
            ...next,
          },
        });
      }
      return this.repo.findById(id, tx);
    });

    await this.invalidateSnippet(id);
    return this.withOwnerFlags(row as SnippetRow, userId);
  }

  /**
   * Deletes a snippet (versions, likes, comments and collection items cascade in SQL).
   * @throws {ForbiddenError} The user is not the author.
   */
  async remove(id: string, userId: string): Promise<void> {
    await this.requireOwned(id, userId);
    await this.prisma.snippet.delete({ where: { id } });
    await this.invalidateSnippet(id);
  }

  // ------------------------------------------------------------------ versions

  /** Version history, newest first. Visibility rules of {@link getById} apply. */
  async listVersions(id: string, viewerId: string | null): Promise<SnippetVersionDto[]> {
    await this.requireVisible(id, viewerId);
    return (await this.repo.listVersions(id)).map(toVersionDto);
  }

  /** One version snapshot. */
  async getVersion(
    id: string,
    version: number,
    viewerId: string | null,
  ): Promise<SnippetVersionDto> {
    await this.requireVisible(id, viewerId);
    const v = await this.repo.findVersion(id, version);
    if (!v) throw new NotFoundError('Version');
    return toVersionDto(v);
  }

  /**
   * Restores an old version **without rewriting history**: its content is applied as a brand-new
   * version (`v(n+1) = copy of v(k)`), so the restore itself can be undone.
   *
   * @param id - Snippet id.
   * @param version - Version number to restore.
   * @param userId - Must be the author.
   * @returns The snippet after the restore.
   */
  async restoreVersion(id: string, version: number, userId: string): Promise<SnippetViewDto> {
    await this.requireOwned(id, userId);
    const snapshot = await this.repo.findVersion(id, version);
    if (!snapshot) throw new NotFoundError('Version');
    return this.update(id, userId, {
      ...pickContent(snapshot),
      // Stored snapshots were validated on write, so the language id is a known one.
      language: snapshot.language as UpdateSnippetInput['language'],
      message: `Restored from v${version}`,
    });
  }

  // ------------------------------------------------------------------ fork

  /**
   * Forks (clones) a snippet into the current user's account.
   *
   * @description Runs as one ACID transaction:
   *  1. read the source (must be public or owned),
   *  2. insert the copy with `forkedFromId` pointing to the original,
   *  3. insert its version 1 snapshot ("Forked from @user/title v{n}"),
   *  4. atomically increment the original's `fork_count`.
   * If any step fails PostgreSQL rolls everything back: there is never a fork without its version
   * or a counter that does not match the real number of forks.
   *
   * @param id - Snippet to fork.
   * @param userId - New owner.
   * @param db - Optional outer transaction (used by deep collection forks).
   * @returns The new snippet.
   * @throws {NotFoundError} Unknown or private snippet.
   */
  async fork(id: string, userId: string, db?: Prisma.TransactionClient): Promise<SnippetViewDto> {
    const run = async (tx: Prisma.TransactionClient): Promise<SnippetRow> => {
      const source = await this.repo.findById(id, tx);
      if (!source || (!source.isPublic && source.authorId !== userId))
        throw new NotFoundError('Snippet');

      const fork = await this.repo.create(
        {
          ...pickContent(source),
          kind: source.kind,
          framework: source.framework,
          tags: source.tags,
          isPublic: true,
          authorId: userId,
          forkedFromId: source.id,
        },
        `Forked from @${source.author.username}/${source.title} (v${source.currentVersion})`,
        tx,
      );
      await tx.snippet.update({ where: { id: source.id }, data: { forkCount: { increment: 1 } } });
      return fork;
    };

    const row = db ? await run(db) : await this.prisma.$transaction(run);
    await this.invalidateSnippet(id);
    return { ...toSnippetDto(row), likedByMe: false, bookmarkedByMe: false };
  }

  // ------------------------------------------------------------------ export

  /**
   * Builds a real file for download: the raw source for code snippets, or a single self-contained
   * `.html` document (HTML + `<style>` + `<script>`) for components.
   */
  async download(id: string, viewerId: string | null): Promise<DownloadFile> {
    const s = await this.requireVisible(id, viewerId);
    if (s.kind === 'COMPONENT') {
      return {
        fileName: fileNameFor(s.title, 'html'),
        contentType: 'text/html; charset=utf-8',
        content: buildStandaloneHtml(s.title, s.html, s.css, s.js),
      };
    }
    return {
      fileName: fileNameFor(s.title, s.language),
      contentType: 'text/plain; charset=utf-8',
      content: s.code.endsWith('\n') ? s.code : `${s.code}\n`,
    };
  }

  // ------------------------------------------------------------------ helpers

  /** Adds `likedByMe` / `bookmarkedByMe` to cached, viewer-agnostic DTOs with 2 small queries. */
  async withViewerState(items: SnippetDto[], viewerId: string | null): Promise<SnippetViewDto[]> {
    if (!viewerId) return items.map((s) => ({ ...s, likedByMe: false, bookmarkedByMe: false }));
    const state = await this.repo.viewerState(
      viewerId,
      items.map((s) => s.id),
    );
    return items.map((s) => ({
      ...s,
      likedByMe: state.liked.has(s.id),
      bookmarkedByMe: state.bookmarked.has(s.id),
    }));
  }

  /** Removes a snippet and every list that may contain it from the cache. */
  async invalidateSnippet(id: string): Promise<void> {
    await this.cache.del(cacheKeys.snippet(id));
    await this.invalidateFeeds();
  }

  private async invalidateFeeds(): Promise<void> {
    await this.cache.delByPrefix(cacheKeys.trendingPrefix);
    await this.cache.del(cacheKeys.languagesStats);
  }

  private async page(
    where: Prisma.SnippetWhereInput,
    orderBy: Prisma.SnippetOrderByWithRelationInput[],
    q: { cursor?: string; limit: number },
  ): Promise<CursorPage<SnippetDto>> {
    const page = await this.repo.list(where, orderBy, q.cursor, q.limit);
    return { items: page.items.map(toSnippetDto), nextCursor: page.nextCursor };
  }

  private async withOwnerFlags(row: SnippetRow, userId: string): Promise<SnippetViewDto> {
    const [view] = await this.withViewerState([toSnippetDto(row)], userId);
    return view as SnippetViewDto;
  }

  private async requireVisible(id: string, viewerId: string | null): Promise<SnippetRow> {
    const row = await this.repo.findById(id);
    if (!row || (!row.isPublic && row.authorId !== viewerId)) throw new NotFoundError('Snippet');
    return row;
  }

  private async requireOwned(id: string, userId: string): Promise<SnippetRow> {
    const row = await this.repo.findById(id);
    if (!row) throw new NotFoundError('Snippet');
    if (row.authorId !== userId)
      throw new ForbiddenError('Only the author can modify this snippet');
    return row;
  }

  private cleanContent(c: SnippetContent): SnippetContent {
    return {
      title: sanitizePlainText(c.title),
      description: sanitizePlainText(c.description, { multiline: true }),
      language: c.language,
      code: sanitizeCode(c.code),
      html: sanitizeCode(c.html),
      css: sanitizeCode(c.css),
      js: sanitizeCode(c.js),
    };
  }
}

/** Removes keys whose value is `undefined` so spreading a partial does not erase fields. */
function stripUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/**
 * Builds the standalone document used by downloads. `</script` inside user JS is escaped so the
 * code cannot close the script element early and inject markup.
 */
export function buildStandaloneHtml(title: string, html: string, css: string, js: string): string {
  const safeTitle = title.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const safeCss = css.replace(/<\/style/gi, '<\\/style');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<style>
${safeCss}
</style>
</head>
<body>
${html}
<script>
${safeJs}
</script>
</body>
</html>
`;
}
