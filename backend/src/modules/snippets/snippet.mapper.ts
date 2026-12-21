import type { Prisma, SnippetKind, SnippetVersion } from '@prisma/client';
import { publicUserSelect, toPublicUser, type PublicUserDto } from '../users/user.mapper';

/**
 * Prisma `include` used by every query that returns a full snippet:
 * the author (public fields only) and a tiny summary of the original when it is a fork.
 */
export const snippetInclude = {
  author: { select: publicUserSelect },
  forkedFrom: {
    select: { id: true, title: true, author: { select: { username: true, displayName: true } } },
  },
} satisfies Prisma.SnippetInclude;

export type SnippetRow = Prisma.SnippetGetPayload<{ include: typeof snippetInclude }>;

/** Public representation of a snippet (cache-friendly: no viewer-specific data). */
export interface SnippetDto {
  id: string;
  title: string;
  description: string;
  kind: SnippetKind;
  language: string;
  framework: string | null;
  tags: string[];
  code: string;
  html: string;
  css: string;
  js: string;
  isPublic: boolean;
  likeCount: number;
  forkCount: number;
  commentCount: number;
  viewCount: number;
  currentVersion: number;
  author: PublicUserDto;
  forkedFrom: {
    id: string;
    title: string;
    author: { username: string; displayName: string };
  } | null;
  createdAt: string;
  updatedAt: string;
}

/** Snippet enriched with the state of the current viewer. */
export interface SnippetViewDto extends SnippetDto {
  likedByMe: boolean;
  bookmarkedByMe: boolean;
}

export interface SnippetVersionDto {
  id: string;
  version: number;
  title: string;
  description: string;
  language: string;
  code: string;
  html: string;
  css: string;
  js: string;
  message: string;
  createdAt: string;
}

/**
 * Maps a Prisma row (with {@link snippetInclude}) to its DTO.
 * @param row - Database row.
 * @returns Serialisable DTO.
 */
export function toSnippetDto(row: SnippetRow): SnippetDto {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    kind: row.kind,
    language: row.language,
    framework: row.framework,
    tags: row.tags,
    code: row.code,
    html: row.html,
    css: row.css,
    js: row.js,
    isPublic: row.isPublic,
    likeCount: row.likeCount,
    forkCount: row.forkCount,
    commentCount: row.commentCount,
    viewCount: row.viewCount,
    currentVersion: row.currentVersion,
    author: toPublicUser(row.author),
    forkedFrom: row.forkedFrom,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Maps a version snapshot to its DTO. */
export function toVersionDto(v: SnippetVersion): SnippetVersionDto {
  return {
    id: v.id,
    version: v.version,
    title: v.title,
    description: v.description,
    language: v.language,
    code: v.code,
    html: v.html,
    css: v.css,
    js: v.js,
    message: v.message,
    createdAt: v.createdAt.toISOString(),
  };
}
