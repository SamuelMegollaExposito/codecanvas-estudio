import { Prisma, type PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { BadRequestError, NotFoundError } from '../../shared/errors/app-error';
import { cursorArgs, toCursorPage, type CursorPage } from '../../shared/http/pagination';
import { sanitizePlainText } from '../../shared/security/sanitize';
import { publicUserSelect, toPublicUser, type PublicUserDto } from './user.mapper';

const optionalUrl = z
  .string()
  .trim()
  .max(200)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), 'Only http(s) links are allowed')
  .nullable()
  .or(z.literal('').transform(() => null));

/** Body of `PATCH /api/users/me`. `javascript:` URLs are rejected by the refine above. */
export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(64),
    bio: z.string().max(280).nullable(),
    avatarUrl: optionalUrl,
    githubUrl: optionalUrl,
    websiteUrl: optionalUrl,
  })
  .partial();
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/** Public profile page payload. */
export interface ProfileDto extends PublicUserDto {
  stats: {
    followers: number;
    following: number;
    snippets: number;
    starsReceived: number;
    forksReceived: number;
  };
  languages: Array<{ language: string; count: number }>;
  followedByMe: boolean;
}

/**
 * @description User profile and social graph use cases (follow / unfollow, followers lists).
 */
export class UserService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Builds the profile page: counters, stars received (sum of likes of their public snippets),
   * language distribution and whether the viewer follows them. Independent queries run in parallel.
   *
   * @throws {NotFoundError} Unknown username.
   */
  async getProfile(username: string, viewerId: string | null): Promise<ProfileDto> {
    const user = await this.requireUser(username);
    const publicSnippets: Prisma.SnippetWhereInput = { authorId: user.id, isPublic: true };

    const [followers, following, snippets, sums, languages, follow] = await Promise.all([
      this.prisma.follow.count({ where: { followingId: user.id } }),
      this.prisma.follow.count({ where: { followerId: user.id } }),
      this.prisma.snippet.count({ where: publicSnippets }),
      this.prisma.snippet.aggregate({
        where: publicSnippets,
        _sum: { likeCount: true, forkCount: true },
      }),
      this.prisma.snippet.groupBy({
        by: ['language'],
        where: publicSnippets,
        _count: { _all: true },
        orderBy: { _count: { language: 'desc' } },
      }),
      viewerId
        ? this.prisma.follow.findUnique({
            where: { followerId_followingId: { followerId: viewerId, followingId: user.id } },
          })
        : Promise.resolve(null),
    ]);

    return {
      ...toPublicUser(user),
      stats: {
        followers,
        following,
        snippets,
        starsReceived: sums._sum.likeCount ?? 0,
        forksReceived: sums._sum.forkCount ?? 0,
      },
      languages: languages.map((l) => ({ language: l.language, count: l._count._all })),
      followedByMe: Boolean(follow),
    };
  }

  /** Updates the authenticated user's profile. */
  async updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUserDto> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...input,
        ...(input.displayName !== undefined
          ? { displayName: sanitizePlainText(input.displayName) }
          : {}),
        ...(input.bio !== undefined
          ? { bio: input.bio === null ? null : sanitizePlainText(input.bio) }
          : {}),
      },
      select: publicUserSelect,
    });
    return toPublicUser(user);
  }

  /**
   * Follows a user. Idempotent (duplicate edge → P2002 ignored).
   * @throws {BadRequestError} When trying to follow yourself.
   */
  async follow(
    followerId: string,
    username: string,
  ): Promise<{ following: true; followers: number }> {
    const target = await this.requireUser(username);
    if (target.id === followerId) throw new BadRequestError('You cannot follow yourself');
    try {
      await this.prisma.follow.create({ data: { followerId, followingId: target.id } });
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
    }
    return {
      following: true,
      followers: await this.prisma.follow.count({ where: { followingId: target.id } }),
    };
  }

  /** Unfollows a user. Idempotent. */
  async unfollow(
    followerId: string,
    username: string,
  ): Promise<{ following: false; followers: number }> {
    const target = await this.requireUser(username);
    await this.prisma.follow.deleteMany({ where: { followerId, followingId: target.id } });
    return {
      following: false,
      followers: await this.prisma.follow.count({ where: { followingId: target.id } }),
    };
  }

  /** Paginated followers (`direction = 'followers'`) or followed users (`'following'`). */
  async listConnections(
    username: string,
    direction: 'followers' | 'following',
    cursor: string | undefined,
    limit: number,
  ): Promise<CursorPage<PublicUserDto>> {
    const user = await this.requireUser(username);
    const where: Prisma.UserWhereInput =
      direction === 'followers'
        ? { following: { some: { followingId: user.id } } }
        : { followers: { some: { followerId: user.id } } };
    const rows = await this.prisma.user.findMany({
      where,
      select: publicUserSelect,
      orderBy: { username: 'asc' },
      ...cursorArgs(cursor, limit),
    });
    const page = toCursorPage(rows, limit);
    return { items: page.items.map(toPublicUser), nextCursor: page.nextCursor };
  }

  /** Resolves a username to its row. */
  async requireUser(username: string) {
    const user = await this.prisma.user.findUnique({ where: { username: username.toLowerCase() } });
    if (!user) throw new NotFoundError('User');
    return user;
  }
}
