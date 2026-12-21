import { Prisma, type PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { ForbiddenError, NotFoundError } from '../../shared/errors/app-error';
import { sanitizePlainText } from '../../shared/security/sanitize';
import type { SnippetService } from '../snippets/snippet.service';
import { publicUserSelect, toPublicUser, type PublicUserDto } from '../users/user.mapper';

export const commentBodySchema = z.object({ body: z.string().trim().min(1).max(1000) });

export interface CommentDto {
  id: string;
  body: string;
  snippetId: string;
  author: PublicUserDto;
  createdAt: string;
}

export interface LikeState {
  liked: boolean;
  likeCount: number;
}

/**
 * @description Social interactions on snippets: likes and comments.
 * Counters (`like_count`, `comment_count`) are denormalised on the snippet row so feeds never have
 * to `COUNT(*)`; therefore every insert/delete and its counter update run in **one transaction**.
 */
export class SocialService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly snippets: SnippetService,
  ) {}

  /**
   * Likes a snippet. Idempotent: liking twice keeps one like (the composite primary key
   * `(user_id, snippet_id)` rejects the duplicate with P2002, which we treat as "already liked").
   *
   * @returns The viewer's like state and the fresh counter.
   */
  async like(snippetId: string, userId: string): Promise<LikeState> {
    await this.requirePublicOrOwn(snippetId, userId);
    try {
      await this.prisma.$transaction([
        this.prisma.like.create({ data: { userId, snippetId } }),
        this.prisma.snippet.update({
          where: { id: snippetId },
          data: { likeCount: { increment: 1 } },
        }),
      ]);
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }
    await this.snippets.invalidateSnippet(snippetId);
    return this.likeState(snippetId, true);
  }

  /** Removes a like. Idempotent: the counter only decreases when a row was really deleted. */
  async unlike(snippetId: string, userId: string): Promise<LikeState> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.like.deleteMany({ where: { userId, snippetId } });
      if (count > 0) {
        await tx.snippet.update({
          where: { id: snippetId },
          data: { likeCount: { decrement: count } },
        });
      }
    });
    await this.snippets.invalidateSnippet(snippetId);
    return this.likeState(snippetId, false);
  }

  /** Comments of a snippet in chronological order (max 200). */
  async listComments(snippetId: string, viewerId: string | null): Promise<CommentDto[]> {
    await this.requirePublicOrOwn(snippetId, viewerId);
    const rows = await this.prisma.comment.findMany({
      where: { snippetId },
      orderBy: { createdAt: 'asc' },
      take: 200,
      include: { author: { select: publicUserSelect } },
    });
    return rows.map(toCommentDto);
  }

  /** Adds a comment and increments the counter atomically. */
  async addComment(snippetId: string, userId: string, body: string): Promise<CommentDto> {
    await this.requirePublicOrOwn(snippetId, userId);
    const [comment] = await this.prisma.$transaction([
      this.prisma.comment.create({
        data: { snippetId, authorId: userId, body: sanitizePlainText(body, { multiline: true }) },
        include: { author: { select: publicUserSelect } },
      }),
      this.prisma.snippet.update({
        where: { id: snippetId },
        data: { commentCount: { increment: 1 } },
      }),
    ]);
    await this.snippets.invalidateSnippet(snippetId);
    return toCommentDto(comment);
  }

  /**
   * Deletes a comment. Allowed for the comment author **and** the snippet owner (moderation).
   * @throws {ForbiddenError} Anyone else.
   */
  async deleteComment(commentId: string, userId: string): Promise<void> {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: { snippet: { select: { authorId: true } } },
    });
    if (!comment) throw new NotFoundError('Comment');
    if (comment.authorId !== userId && comment.snippet.authorId !== userId)
      throw new ForbiddenError();
    await this.prisma.$transaction([
      this.prisma.comment.delete({ where: { id: commentId } }),
      this.prisma.snippet.update({
        where: { id: comment.snippetId },
        data: { commentCount: { decrement: 1 } },
      }),
    ]);
    await this.snippets.invalidateSnippet(comment.snippetId);
  }

  private async likeState(snippetId: string, liked: boolean): Promise<LikeState> {
    const s = await this.prisma.snippet.findUnique({
      where: { id: snippetId },
      select: { likeCount: true },
    });
    return { liked, likeCount: s?.likeCount ?? 0 };
  }

  private async requirePublicOrOwn(snippetId: string, userId: string | null): Promise<void> {
    const s = await this.prisma.snippet.findUnique({
      where: { id: snippetId },
      select: { isPublic: true, authorId: true },
    });
    if (!s || (!s.isPublic && s.authorId !== userId)) throw new NotFoundError('Snippet');
  }
}

function toCommentDto(c: {
  id: string;
  body: string;
  snippetId: string;
  createdAt: Date;
  author: Parameters<typeof toPublicUser>[0];
}): CommentDto {
  return {
    id: c.id,
    body: c.body,
    snippetId: c.snippetId,
    author: toPublicUser(c.author),
    createdAt: c.createdAt.toISOString(),
  };
}
