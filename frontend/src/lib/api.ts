import type {
  CollectionDetail,
  CollectionSummary,
  Comment,
  CurrentUser,
  CursorPage,
  Feed,
  LanguageMeta,
  Profile,
  PublicUser,
  SearchResult,
  Snippet,
  SnippetDraft,
  SnippetKind,
  SnippetVersion,
} from './types';

const TOKEN_KEY = 'cc.token';

/** Error thrown for every non-2xx response, carrying the API error contract. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const tokenStore = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

type Query = Record<string, string | number | boolean | undefined | null>;

/** Serialises a query object, skipping empty values. */
export function toQueryString(query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

/**
 * Thin `fetch` wrapper: JSON in/out, Bearer token, typed errors.
 *
 * @param path - Path below `/api`.
 * @param init - Method and JSON body.
 * @returns The parsed JSON (or `undefined` for 204).
 * @throws {ApiError} On HTTP errors.
 */
export async function request<T>(
  path: string,
  init: { method?: string; body?: unknown; query?: Query } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${path}${toQueryString(init.query)}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error ?? {};
    throw new ApiError(
      res.status,
      err.code ?? 'HTTP_ERROR',
      err.message ?? res.statusText,
      err.details,
    );
  }
  return data as T;
}

/**
 * Fetches a file endpoint with the auth header and extracts the server-chosen file name
 * from `Content-Disposition: attachment; filename="..."`.
 */
export async function downloadFile(url: string): Promise<{ blob: Blob; fileName: string }> {
  const token = tokenStore.get();
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new ApiError(res.status, 'DOWNLOAD_FAILED', res.statusText);
  const match = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '');
  return { blob: await res.blob(), fileName: match?.[1] ?? 'snippet.txt' };
}

/** Typed API surface grouped by resource. One function per endpoint. */
export const api = {
  auth: {
    login: (identifier: string, password: string) =>
      request<{ token: string; user: PublicUser }>('/auth/login', {
        method: 'POST',
        body: { identifier, password },
      }),
    register: (body: { username: string; email: string; password: string; displayName?: string }) =>
      request<{ token: string; user: PublicUser }>('/auth/register', { method: 'POST', body }),
    me: () => request<CurrentUser>('/auth/me'),
  },
  snippets: {
    list: (q: {
      feed?: Feed;
      kind?: SnippetKind;
      language?: string;
      cursor?: string;
      limit?: number;
    }) => request<CursorPage<Snippet>>('/snippets', { query: q }),
    get: (id: string) => request<Snippet>(`/snippets/${id}`),
    create: (body: SnippetDraft) => request<Snippet>('/snippets', { method: 'POST', body }),
    update: (id: string, body: Partial<SnippetDraft> & { message?: string }) =>
      request<Snippet>(`/snippets/${id}`, { method: 'PATCH', body }),
    remove: (id: string) => request<void>(`/snippets/${id}`, { method: 'DELETE' }),
    versions: (id: string) => request<SnippetVersion[]>(`/snippets/${id}/versions`),
    restore: (id: string, version: number) =>
      request<Snippet>(`/snippets/${id}/versions/${version}/restore`, { method: 'POST' }),
    fork: (id: string) => request<Snippet>(`/snippets/${id}/fork`, { method: 'POST' }),
    like: (id: string) =>
      request<{ liked: boolean; likeCount: number }>(`/snippets/${id}/like`, { method: 'POST' }),
    unlike: (id: string) =>
      request<{ liked: boolean; likeCount: number }>(`/snippets/${id}/like`, { method: 'DELETE' }),
    comments: (id: string) => request<Comment[]>(`/snippets/${id}/comments`),
    addComment: (id: string, body: string) =>
      request<Comment>(`/snippets/${id}/comments`, { method: 'POST', body: { body } }),
    deleteComment: (commentId: string) =>
      request<void>(`/comments/${commentId}`, { method: 'DELETE' }),
    downloadUrl: (id: string) => `/api/snippets/${id}/download`,
  },
  search: (q: {
    q: string;
    kind?: SnippetKind;
    language?: string;
    limit?: number;
    offset?: number;
  }) => request<SearchResult>('/search', { query: q }),
  users: {
    profile: (username: string) => request<Profile>(`/users/${username}`),
    snippets: (username: string, cursor?: string) =>
      request<CursorPage<Snippet>>(`/users/${username}/snippets`, { query: { cursor, limit: 12 } }),
    collections: (username: string) =>
      request<CollectionSummary[]>(`/users/${username}/collections`),
    follow: (username: string) =>
      request<{ following: boolean; followers: number }>(`/users/${username}/follow`, {
        method: 'POST',
      }),
    unfollow: (username: string) =>
      request<{ following: boolean; followers: number }>(`/users/${username}/follow`, {
        method: 'DELETE',
      }),
    updateMe: (
      body: Partial<Pick<PublicUser, 'displayName' | 'bio' | 'githubUrl' | 'websiteUrl'>>,
    ) => request<PublicUser>('/users/me', { method: 'PATCH', body }),
  },
  collections: {
    mine: (snippetId?: string) =>
      request<CollectionSummary[]>('/me/collections', { query: { snippetId } }),
    get: (id: string) => request<CollectionDetail>(`/collections/${id}`),
    create: (body: { name: string; description?: string; isPublic?: boolean }) =>
      request<CollectionSummary>('/collections', { method: 'POST', body }),
    remove: (id: string) => request<void>(`/collections/${id}`, { method: 'DELETE' }),
    addItem: (id: string, snippetId: string) =>
      request<{ added: true }>(`/collections/${id}/items`, { method: 'POST', body: { snippetId } }),
    removeItem: (id: string, snippetId: string) =>
      request<void>(`/collections/${id}/items/${snippetId}`, { method: 'DELETE' }),
    fork: (id: string, deep: boolean) =>
      request<CollectionSummary>(`/collections/${id}/fork`, { method: 'POST', query: { deep } }),
  },
  meta: {
    languages: () => request<LanguageMeta[]>('/meta/languages'),
  },
};
