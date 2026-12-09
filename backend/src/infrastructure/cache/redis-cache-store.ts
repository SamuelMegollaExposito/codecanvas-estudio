import Redis from 'ioredis';
import type { CacheStore } from './cache-store';

/**
 * @description Redis implementation of {@link CacheStore}.
 * Cache failures are logged and swallowed on purpose: Redis is an optimisation,
 * so an outage must degrade performance, never availability.
 */
export class RedisCacheStore implements CacheStore {
  private readonly client: Redis;

  /**
   * @param url - Redis connection string, e.g. `redis://redis:6379`.
   * @param onError - Logger callback for swallowed errors.
   */
  constructor(
    url: string,
    private readonly onError: (err: unknown) => void = () => undefined,
  ) {
    this.client = new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: false });
    this.client.on('error', (err) => this.onError(err));
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.client.get(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch (err) {
      this.onError(err);
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (err) {
      this.onError(err);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    try {
      await this.client.del(...keys);
    } catch (err) {
      this.onError(err);
    }
  }

  /**
   * Deletes keys by prefix using `SCAN` (non-blocking) instead of `KEYS` (blocks Redis).
   * @param prefix - Key prefix such as `feed:trending:`.
   */
  async delByPrefix(prefix: string): Promise<void> {
    try {
      let cursor = '0';
      do {
        const [next, keys] = await this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
        cursor = next;
        if (keys.length > 0) await this.client.del(...keys);
      } while (cursor !== '0');
    } catch (err) {
      this.onError(err);
    }
  }

  async close(): Promise<void> {
    await this.client.quit();
  }
}
