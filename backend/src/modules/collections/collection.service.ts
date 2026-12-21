import { Prisma, type PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors/app-error';
import { sanitizePlainText } from '../../shared/security/sanitize';
import { snippetInclude, toSnippetDto, type SnippetViewDto } from '../snippets/snippet.mapper';
import type { SnippetService } from '../snippets/snippet.service';
import { publicUserSelect, toPublicUser, type PublicUserDto } from '../users/user.mapper';

export const createCollectionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(300).default(''),
  isPublic: z.boolean().default(true),
});
export const updateCollectionSchema = createCollectionSchema.partial();
export const addItemSchema = z.object({ snippetId: z.string().min(1).max(64) });
export const forkCollectionQuerySchema = z.object({
  /** `true` also forks every snippet into the new owner's account. */
  deep: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

export interface CollectionSummaryDto {
  id: string;
  name: string;
  description: string;
  isPublic: boolean;
  owner: PublicUserDto;
  itemCount: number;
  /** Up to 4 languages present in the collection, for the card badges. */
  languages: string[];
  forkedFrom: { id: string; name: string; owner: { username: string } } | null;
  /** Only filled by `listMine(snippetId)`: whether that snippet is already inside. */
  containsSnippet?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionDetailDto extends CollectionSummaryDto {
  items: SnippetViewDto[];
}

const summaryInclude = {
  owner: { select: publicUserSelect },
  forkedFrom: { select: { id: true, name: true, owner: { select: { username: true } } } },
  items: { select: { snippetId: true, snippet: { select: { language: true, isPublic: true } } } },
} satisfies Prisma.CollectionInclude;

type SummaryRow = Prisma.CollectionGetPayload<{ include: typeof summaryInclude }>;

/**
 * @description Collections = named, shareable groups of bookmarked snippets.
 * Includes the transactional **collection fork** (shallow or deep).
 */
export class CollectionService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly snippets: SnippetService,
  ) {}

  /** Collections of a user. Private ones only for the owner. */
  async listByOwner(ownerId: string, viewerId: string | null): Promise<CollectionSummaryDto[]> {
    const rows = await this.prisma.collection.findMany({
      where: { ownerId, ...(ownerId === viewerId ? {} : { isPublic: true }) },
      include: summaryInclude,
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((r) => toSummary(r, viewerId));
  }

  /**
   * The viewer's own collections; with `snippetId`, each one says whether it already contains
   * that snippet (drives the bookmark dialog checkboxes).
   */
  async listMine(userId: string, snippetId?: string): Promise<CollectionSummaryDto[]> {
    const rows = await this.listByOwner(userId, userId);
    if (!snippetId) return rows;
    const inside = await this.prisma.collectionItem.findMany({
      where: { snippetId, collection: { ownerId: userId } },
      select: { collectionId: true },
    });
    const ids = new Set(inside.map((i) => i.collectionId));
    return rows.map((r) => ({ ...r, containsSnippet: ids.has(r.id) }));
  }

  /** Collection with its (visible) snippets, newest additions first. */
  async getById(id: string, viewerId: string | null): Promise<CollectionDetailDto> {
    const row = await this.requireVisible(id, viewerId);
    const items = await this.prisma.collectionItem.findMany({
      where: {
        collectionId: id,
        snippet: { OR: [{ isPublic: true }, { authorId: viewerId ?? '' }] },
      },
      orderBy: { addedAt: 'desc' },
      include: { snippet: { include: snippetInclude } },
    });
    return {
      ...toSummary(row, viewerId),
      items: await this.snippets.withViewerState(
        items.map((i) => toSnippetDto(i.snippet)),
        viewerId,
      ),
    };
  }

  /** @throws {ConflictError} When the owner already has a collection with that name. */
  async create(
    ownerId: string,
    input: z.infer<typeof createCollectionSchema>,
  ): Promise<CollectionSummaryDto> {
    try {
      const row = await this.prisma.collection.create({
        data: {
          ownerId,
          name: sanitizePlainText(input.name),
          description: sanitizePlainText(input.description, { multiline: true }),
          isPublic: input.isPublic,
        },
        include: summaryInclude,
      });
      return toSummary(row, ownerId);
    } catch (err) {
      throw uniqueNameConflict(err);
    }
  }

  async update(
    id: string,
    userId: string,
    input: z.infer<typeof updateCollectionSchema>,
  ): Promise<CollectionSummaryDto> {
    await this.requireOwned(id, userId);
    try {
      const row = await this.prisma.collection.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: sanitizePlainText(input.name) } : {}),
          ...(input.description !== undefined
            ? { description: sanitizePlainText(input.description, { multiline: true }) }
            : {}),
          ...(input.isPublic !== undefined ? { isPublic: input.isPublic } : {}),
        },
        include: summaryInclude,
      });
      return toSummary(row, userId);
    } catch (err) {
      throw uniqueNameConflict(err);
    }
  }

  async remove(id: string, userId: string): Promise<void> {
    await this.requireOwned(id, userId);
    await this.prisma.collection.delete({ where: { id } });
  }

  /** Bookmarks a snippet into a collection (idempotent upsert). */
  async addItem(id: string, userId: string, snippetId: string): Promise<{ added: true }> {
    await this.requireOwned(id, userId);
    const snippet = await this.prisma.snippet.findUnique({ where: { id: snippetId } });
    if (!snippet || (!snippet.isPublic && snippet.authorId !== userId))
      throw new NotFoundError('Snippet');
    await this.prisma.$transaction([
      this.prisma.collectionItem.upsert({
        where: { collectionId_snippetId: { collectionId: id, snippetId } },
        create: { collectionId: id, snippetId },
        update: {},
      }),
      // Touch the collection so "recently updated" ordering reflects the new bookmark.
      this.prisma.collection.update({ where: { id }, data: { updatedAt: new Date() } }),
    ]);
    return { added: true };
  }

  async removeItem(id: string, userId: string, snippetId: string): Promise<void> {
    await this.requireOwned(id, userId);
    await this.prisma.collectionItem.deleteMany({ where: { collectionId: id, snippetId } });
  }

  /**
   * Forks a whole collection into the viewer's account in **one ACID transaction**.
   *
   * @description
   *  - Shallow (default): the new collection references the same snippets (like copying a playlist).
   *  - Deep (`?deep=true`): every visible snippet is forked too (each fork = copy + version 1 +
   *    `fork_count` increment of the original) and the new collection points to the copies.
   * Either everything is created or nothing is: an error in the 7th snippet rolls back the
   * collection and the 6 previous forks. The name gets a " (fork)" suffix (or a counter) to
   * respect the `(owner_id, name)` unique constraint.
   *
   * @param id - Collection to fork.
   * @param userId - New owner.
   * @param deep - Also fork the snippets.
   * @returns The new collection.
   */
  async fork(id: string, userId: string, deep: boolean): Promise<CollectionSummaryDto> {
    const source = await this.requireVisible(id, userId);
    const visibleIds = source.items
      .filter((i) => i.snippet.isPublic || source.ownerId === userId)
      .map((i) => i.snippetId);

    const newId = await this.prisma.$transaction(
      async (tx) => {
        const name = await availableName(tx, userId, `${source.name} (fork)`);
        const created = await tx.collection.create({
          data: {
            name,
            description: source.description,
            isPublic: true,
            ownerId: userId,
            forkedFromId: source.id,
          },
        });

        let snippetIds = visibleIds;
        if (deep) {
          snippetIds = [];
          for (const sid of visibleIds) {
            const fork = await this.snippets.fork(sid, userId, tx);
            snippetIds.push(fork.id);
          }
        }
        if (snippetIds.length > 0) {
          await tx.collectionItem.createMany({
            data: snippetIds.map((snippetId) => ({ collectionId: created.id, snippetId })),
          });
        }
        return created.id;
      },
      { timeout: 20_000, isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );

    const row = await this.prisma.collection.findUniqueOrThrow({
      where: { id: newId },
      include: summaryInclude,
    });
    return toSummary(row, userId);
  }

  private async requireVisible(id: string, viewerId: string | null): Promise<SummaryRow> {
    const row = await this.prisma.collection.findUnique({ where: { id }, include: summaryInclude });
    if (!row || (!row.isPublic && row.ownerId !== viewerId)) throw new NotFoundError('Collection');
    return row;
  }

  private async requireOwned(id: string, userId: string): Promise<void> {
    const row = await this.prisma.collection.findUnique({
      where: { id },
      select: { ownerId: true },
    });
    if (!row) throw new NotFoundError('Collection');
    if (row.ownerId !== userId)
      throw new ForbiddenError('Only the owner can modify this collection');
  }
}

/** Finds `base`, `base 2`, `base 3`... that is still free for this owner. */
async function availableName(
  tx: Prisma.TransactionClient,
  ownerId: string,
  base: string,
): Promise<string> {
  const trimmed = base.slice(0, 74);
  const taken = await tx.collection.findMany({
    where: { ownerId, name: { startsWith: trimmed } },
    select: { name: true },
  });
  const names = new Set(taken.map((t) => t.name));
  if (!names.has(trimmed)) return trimmed;
  let n = 2;
  while (names.has(`${trimmed} ${n}`)) n++;
  return `${trimmed} ${n}`;
}

function uniqueNameConflict(err: unknown): unknown {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    return new ConflictError('You already have a collection with that name', { field: 'name' });
  }
  return err;
}

function toSummary(row: SummaryRow, viewerId: string | null): CollectionSummaryDto {
  const visible = row.items.filter((i) => i.snippet.isPublic || row.ownerId === viewerId);
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPublic: row.isPublic,
    owner: toPublicUser(row.owner),
    itemCount: visible.length,
    languages: [...new Set(visible.map((i) => i.snippet.language))].slice(0, 4),
    forkedFrom: row.forkedFrom,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
