import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from './logger';

export const cacheMetrics = {
  hits: 0,
  misses: 0,
};

class CacheService {
  private redisClient: Redis | null = null;
  private redisPub: Redis | null = null;
  private redisSub: Redis | null = null;
  
  // In-memory fallback (L1/Fallback)
  private memoryCache: Map<string, { value: string; expiresAt: number }> = new Map();

  constructor() {
    if (env.REDIS_URL) {
      try {
        this.redisClient = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1, commandTimeout: 2000 });
        this.redisPub = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });
        this.redisSub = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });

        this.redisClient.on('error', (err) => logger.warn(`[Cache] Redis error: ${err.message}`));
        this.redisPub.on('error', (err) => logger.warn(`[Cache] Redis pub error: ${err.message}`));
        this.redisSub.on('error', (err) => logger.warn(`[Cache] Redis sub error: ${err.message}`));
        
        // Listen to pub/sub for cache invalidations across instances
        this.redisSub.subscribe('config:updated', (err) => {
          if (err) logger.error('[Cache] Failed to subscribe to config:updated', err);
        });

        this.redisSub.on('message', (channel, message) => {
          if (channel === 'config:updated') {
            const { pattern } = JSON.parse(message);
            this.invalidateLocal(pattern);
          }
        });

      } catch (err: any) {
        logger.warn(`[Cache] Failed to initialize Redis. Using memory fallback. ${err.message}`);
      }
    } else {
      // Em produção, Redis é obrigatório — logar como error
      if (env.NODE_ENV === 'production') {
        logger.error('[Cache] REDIS_URL not configured in production! Redis is required. Falling back to memory (NOT RECOMMENDED).');
      } else if (env.NODE_ENV !== 'test') {
        // Em dev/staging: avisa mas não é crítico
        logger.warn('[Cache] REDIS_URL not configured. Using memory fallback.');
      }
      // Em test: silêncio total (comportamento esperado)
    }
  }

  private isRedisConnected(): boolean {
    return this.redisClient?.status === 'ready';
  }

  public async get<T>(key: string): Promise<T | null> {
    try {
      // 1. Tenta pegar do Redis se disponível
      if (this.isRedisConnected()) {
        const data = await this.redisClient!.get(key);
        if (data) {
          cacheMetrics.hits++;
          return JSON.parse(data) as T;
        }
      } else {
        // 2. Fallback local
        const item = this.memoryCache.get(key);
        if (item) {
          if (Date.now() < item.expiresAt) {
            cacheMetrics.hits++;
            return JSON.parse(item.value) as T;
          } else {
            this.memoryCache.delete(key);
          }
        }
      }
      
      cacheMetrics.misses++;
      return null;
    } catch (err: any) {
      logger.error(`[Cache] Get error for key ${key}: ${err.message}`);
      cacheMetrics.misses++;
      return null;
    }
  }

  public async set(key: string, value: any, ttlSeconds: number): Promise<void> {
    const stringValue = JSON.stringify(value);
    try {
      if (this.isRedisConnected()) {
        await this.redisClient!.setex(key, ttlSeconds, stringValue);
      } else {
        // Fallback local
        this.memoryCache.set(key, {
          value: stringValue,
          expiresAt: Date.now() + (ttlSeconds * 1000),
        });
      }
    } catch (err: any) {
      logger.error(`[Cache] Set error for key ${key}: ${err.message}`);
    }
  }

  public async invalidate(pattern: string): Promise<void> {
    try {
      if (this.isRedisConnected()) {
        const keys = await this.redisClient!.keys(pattern);
        if (keys.length > 0) {
          await this.redisClient!.del(...keys);
        }
        // Notifica outras instâncias para limparem seus caches locais caso estejam de fallback
        await this.redisPub!.publish('config:updated', JSON.stringify({ pattern }));
      } else {
        this.invalidateLocal(pattern);
      }
    } catch (err: any) {
      logger.error(`[Cache] Invalidate error for pattern ${pattern}: ${err.message}`);
    }
  }

  private invalidateLocal(pattern: string) {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    for (const key of this.memoryCache.keys()) {
      if (regex.test(key)) {
        this.memoryCache.delete(key);
      }
    }
  }
}

export const cache = new CacheService();
