import type { User } from '@prisma/client';

/** User fields that are safe to expose publicly (never the email or the password hash). */
export interface PublicUserDto {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  createdAt: string;
}

/** Prisma `select` matching {@link PublicUserDto}; reused by every query that embeds an author. */
export const publicUserSelect = {
  id: true,
  username: true,
  displayName: true,
  bio: true,
  avatarUrl: true,
  githubUrl: true,
  websiteUrl: true,
  createdAt: true,
} as const;

type PublicUserRow = Pick<User, keyof typeof publicUserSelect>;

/**
 * Maps a database row to its public DTO (dates as ISO strings for JSON stability).
 *
 * @param user - Row selected with {@link publicUserSelect} or a full `User`.
 * @returns The public representation.
 */
export function toPublicUser(user: PublicUserRow): PublicUserDto {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    githubUrl: user.githubUrl,
    websiteUrl: user.websiteUrl,
    createdAt: user.createdAt.toISOString(),
  };
}
