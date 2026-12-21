/**
 * DTOs returned by the CodeCanvas API. They mirror the backend mappers
 * (`*.mapper.ts`) so a contract change shows up as a type error on both sides.
 */

export type SnippetKind = 'SNIPPET' | 'COMPONENT';
export type Feed = 'explore' | 'trending' | 'following';

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  createdAt: string;
}

export interface CurrentUser extends PublicUser {
  email: string;
}

export interface Snippet {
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
  author: PublicUser;
  forkedFrom: {
    id: string;
    title: string;
    author: { username: string; displayName: string };
  } | null;
  createdAt: string;
  updatedAt: string;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
  rank?: number;
}

export interface SnippetVersion {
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

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}

export interface SearchResult {
  query: string;
  total: number;
  items: Snippet[];
}

export interface Comment {
  id: string;
  body: string;
  snippetId: string;
  author: PublicUser;
  createdAt: string;
}

export interface CollectionSummary {
  id: string;
  name: string;
  description: string;
  isPublic: boolean;
  owner: PublicUser;
  itemCount: number;
  languages: string[];
  forkedFrom: { id: string; name: string; owner: { username: string } } | null;
  containsSnippet?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionDetail extends CollectionSummary {
  items: Snippet[];
}

export interface Profile extends PublicUser {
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

export interface LanguageMeta {
  id: string;
  label: string;
  extension: string;
  count: number;
}

/** Payload used by the editor for create (POST) and update (PATCH). */
export interface SnippetDraft {
  kind: SnippetKind;
  title: string;
  description: string;
  language: string;
  framework: string | null;
  tags: string[];
  code: string;
  html: string;
  css: string;
  js: string;
  isPublic: boolean;
}
