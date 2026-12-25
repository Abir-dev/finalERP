import Redis from 'ioredis';
import logger from '../logger/logger';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

/**
 * Lightweight in-memory Redis-compatible fallback when a Redis server is unreachable.
 * Ensures local development keeps working without crashing while still using real TTLs.
 */
class InMemoryStore {
  private kv = new Map<string, MemoryEntry>();
  private sets = new Map<string, Set<string>>();

  private isExpired(key: string): boolean {
    const entry = this.kv.get(key);
    if (!entry) return true;
    if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
      this.kv.delete(key);
      return true;
    }
    return false;
  }

  async get(key: string): Promise<string | null> {
    if (this.isExpired(key)) return null;
    return this.kv.get(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const expiresAt =
      ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null;
    this.kv.set(key, { value, expiresAt });
  }

  async del(...keys: string[]): Promise<void> {
    for (const key of keys) {
      this.kv.delete(key);
      this.sets.delete(key);
    }
  }

  async sadd(key: string, ...members: string[]): Promise<void> {
    let set = this.sets.get(key);
    if (!set) {
      set = new Set<string>();
      this.sets.set(key, set);
    }
    members.forEach((m) => set!.add(m));
  }

  async srem(key: string, ...members: string[]): Promise<void> {
    const set = this.sets.get(key);
    if (!set) return;
    members.forEach((m) => set.delete(m));
    if (set.size === 0) {
      this.sets.delete(key);
    }
  }

  async smembers(key: string): Promise<string[]> {
    const set = this.sets.get(key);
    return set ? Array.from(set) : [];
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    const entry = this.kv.get(key);
    if (entry) {
      entry.expiresAt = Date.now() + ttlSeconds * 1000;
    }
  }
}

class RedisStoreManager {
  private client: Redis | null = null;
  private memory = new InMemoryStore();
  private connected = false;
  private urlConfigured = false;
  private warnedFallback = false;

  constructor() {
    this.init();
  }

  private init(): void {
    if (process.env.REDIS_ENABLED === 'false') {
      logger.info('Redis disabled via REDIS_ENABLED=false; using in-memory session store.');
      return;
    }

    const redisUrl = process.env.REDIS_URL;
    const host = process.env.REDIS_HOST || '127.0.0.1';
    const port = Number(process.env.REDIS_PORT || 6379);
    const password = process.env.REDIS_PASSWORD || undefined;
    this.urlConfigured = Boolean(redisUrl || process.env.REDIS_HOST);

    try {
      const commonOptions = {
        maxRetriesPerRequest: 1,
        enableReadyCheck: true,
        lazyConnect: false,
        retryStrategy: (times: number) => {
          // Back off up to 30s so offline local dev doesn't spin CPU
          return Math.min(times * 1000, 30000);
        },
      };

      this.client = redisUrl
        ? new Redis(redisUrl, {
            ...commonOptions,
            ...(redisUrl.startsWith('rediss://') ? { tls: {} } : {}),
          })
        : new Redis({
            host,
            port,
            password,
            ...commonOptions,
          });

      this.client.on('ready', () => {
        this.connected = true;
        this.warnedFallback = false;
        logger.info(`Redis connected (${redisUrl ? 'REDIS_URL' : `${host}:${port}`})`);
      });

      this.client.on('close', () => {
        this.connected = false;
      });

      this.client.on('error', (err) => {
        this.connected = false;
        if (!this.warnedFallback) {
          this.warnedFallback = true;
          logger.warn(
            `Redis unavailable (${err.message}). Falling back to in-memory session store until Redis is reachable.`
          );
        }
      });
    } catch (err) {
      logger.warn('Failed to initialize Redis client; using in-memory store:', err);
      this.client = null;
      this.connected = false;
    }
  }

  private get activeRedis(): Redis | null {
    return this.client && this.connected ? this.client : null;
  }

  getStatus(): {
    mode: 'redis' | 'memory';
    connected: boolean;
    urlConfigured: boolean;
  } {
    const isRedis = Boolean(this.activeRedis);
    return {
      mode: isRedis ? 'redis' : 'memory',
      connected: isRedis,
      urlConfigured: this.urlConfigured,
    };
  }

  async get(key: string): Promise<string | null> {
    const r = this.activeRedis;
    if (r) {
      try {
        return await r.get(key);
      } catch {
        // Fallback below
      }
    }
    return this.memory.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const r = this.activeRedis;
    if (r) {
      try {
        if (ttlSeconds && ttlSeconds > 0) {
          await r.set(key, value, 'EX', ttlSeconds);
        } else {
          await r.set(key, value);
        }
        return;
      } catch {
        // Fallback below
      }
    }
    await this.memory.set(key, value, ttlSeconds);
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    const r = this.activeRedis;
    if (r) {
      try {
        await r.del(...keys);
      } catch {
        // Ignore and clear memory too
      }
    }
    await this.memory.del(...keys);
  }

  async sadd(key: string, ...members: string[]): Promise<void> {
    if (members.length === 0) return;
    const r = this.activeRedis;
    if (r) {
      try {
        await r.sadd(key, ...members);
        return;
      } catch {
        // Fallback below
      }
    }
    await this.memory.sadd(key, ...members);
  }

  async srem(key: string, ...members: string[]): Promise<void> {
    if (members.length === 0) return;
    const r = this.activeRedis;
    if (r) {
      try {
        await r.srem(key, ...members);
        return;
      } catch {
        // Fallback below
      }
    }
    await this.memory.srem(key, ...members);
  }

  async smembers(key: string): Promise<string[]> {
    const r = this.activeRedis;
    if (r) {
      try {
        return await r.smembers(key);
      } catch {
        // Fallback below
      }
    }
    return this.memory.smembers(key);
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    const r = this.activeRedis;
    if (r) {
      try {
        await r.expire(key, ttlSeconds);
        return;
      } catch {
        // Fallback below
      }
    }
    await this.memory.expire(key, ttlSeconds);
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {
        this.client.disconnect();
      }
      this.connected = false;
    }
  }
}

export const redisStore = new RedisStoreManager();
