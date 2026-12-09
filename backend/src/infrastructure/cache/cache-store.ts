/**
 * @description Port (in the Clean Architecture sense) for a key/value cache.
 * Services depend on this interface, never on Redis directly (Dependency Inversion),
 * so tests can plug the in-memory adapter and production plugs {@link RedisCacheStore}.
 */
export interface CacheStore {
  /** Returns the parsed JSON value or `null` on a miss. */
  get<T>(key: string): Promise<T | null>;
  /** Stores a JSON-serialisable value for `ttlSeconds`. */
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  /** Deletes exact keys. */
  del(...keys: string[]): Promise<void>;
  /** Deletes every key that starts with `prefix` (feeds, paginated pages...). */
  delByPrefix(prefix: string): Promise<void>;
  /** Releases connections. */
  close(): Promise<void>;
}

/**
 * Read-through helper: returns the cached value or computes, stores and returns it.
 *
 * @param cache - Cache adapter.
 * @param key - Cache key.
 * @param ttlSeconds - Time to live of the computed value.
 * @param loader - Function that produces the fresh value on a miss.
 * @returns The cached or freshly loaded value.
 */
export async function remember<T>(
  cache: CacheStore,
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  const hit = await cache.get<T>(key);
  if (hit !== null) return hit;
  const fresh = await loader();
  await cache.set(key, fresh, ttlSeconds);
  return fresh;
}

/** Centralised cache key builders: one place to read every key the app uses. */
export const cacheKeys = {
  snippet: (id: string) => `snippet:${id}`,
  trendingPrefix: 'feed:trending:',
  trending: (cursor: string | undefined, limit: number, filters: string) =>
    `feed:trending:${filters}:${cursor ?? 'first'}:${limit}`,
  languagesStats: 'stats:languages',
};
