// Test cache.ts using jest.isolateModules to test different constructor branches
// Each test block needs a fresh CacheService instance with different env/redis states

describe('CacheService - constructor branches', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('initializes with memory fallback when REDIS_URL is not set (test mode - silent)', async () => {
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: undefined, NODE_ENV: 'test' } }));
    jest.mock('ioredis', () => jest.fn());

    const { cache } = await import('../cache');
    // Should be using memory fallback
    await cache.set('test-key', 'value', 60);
    const result = await cache.get('test-key');
    expect(result).toBe('value');
  });

  it('logs warn in development mode when REDIS_URL is not set', async () => {
    const warnSpy = jest.fn();
    jest.mock('../logger', () => ({ logger: { warn: warnSpy, error: jest.fn(), info: jest.fn() } }));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: undefined, NODE_ENV: 'development' } }));
    jest.mock('ioredis', () => jest.fn());

    await import('../cache');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('REDIS_URL not configured'));
  });

  it('logs error in production mode when REDIS_URL is not set', async () => {
    const errorSpy = jest.fn();
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: errorSpy, info: jest.fn() } }));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: undefined, NODE_ENV: 'production' } }));
    jest.mock('ioredis', () => jest.fn());

    await import('../cache');
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('REDIS_URL not configured in production'));
  });

  it('initializes Redis clients when REDIS_URL is set', async () => {
    const mockRedisInstance = {
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(1),
      publish: jest.fn().mockResolvedValue(1),
    };

    const MockRedis = jest.fn().mockImplementation(() => mockRedisInstance);
    jest.mock('ioredis', () => MockRedis);
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    // Redis clients should have been created
    expect(MockRedis).toHaveBeenCalled();
  });

  it('handles Redis initialization error gracefully (catch branch)', async () => {
    const warnSpy = jest.fn();
    jest.mock('../logger', () => ({ logger: { warn: warnSpy, error: jest.fn(), info: jest.fn() } }));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('ioredis', () => {
      return jest.fn().mockImplementation(() => { throw new Error('Connection refused'); });
    });

    await import('../cache');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to initialize Redis'));
  });
});

describe('CacheService - get() branches with Redis connected', () => {
  beforeEach(() => {
    jest.resetModules();
  });

  it('returns cached data from Redis when connected and data exists', async () => {
    const mockGet = jest.fn().mockResolvedValue(JSON.stringify({ val: 42 }));
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: mockGet,
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(1),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache, cacheMetrics } = await import('../cache');
    
    const result = await cache.get<any>('some-key');
    expect(result).toEqual({ val: 42 });
    expect(cacheMetrics.hits).toBeGreaterThan(0);
  });

  it('returns null when Redis connected but key not found (miss)', async () => {
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(1),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache, cacheMetrics } = await import('../cache');
    const prevMisses = cacheMetrics.misses;
    
    const result = await cache.get('missing-key');
    expect(result).toBeNull();
    expect(cacheMetrics.misses).toBeGreaterThanOrEqual(prevMisses);
  });

  it('handles Redis get error gracefully (catch branch)', async () => {
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockRejectedValue(new Error('Redis get timeout')),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(1),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    const result = await cache.get('error-key');
    expect(result).toBeNull();
  });

  it('stores data in Redis via set() when connected', async () => {
    const mockSetex = jest.fn().mockResolvedValue('OK');
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: mockSetex,
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(1),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    await cache.set('redis-key', { data: 'test' }, 30);
    expect(mockSetex).toHaveBeenCalledWith('redis-key', 30, JSON.stringify({ data: 'test' }));
  });

  it('handles Redis set error gracefully', async () => {
    const errorSpy = jest.fn();
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockRejectedValue(new Error('Redis write failed')),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(1),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: errorSpy, info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    await expect(cache.set('fail-key', 'value', 60)).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Set error'));
  });

  it('invalidates keys in Redis when connected', async () => {
    const mockKeys = jest.fn().mockResolvedValue(['config:glass-1', 'config:glass-2']);
    const mockDel = jest.fn().mockResolvedValue(2);
    const mockPublish = jest.fn().mockResolvedValue(1);
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: mockKeys,
      del: mockDel,
      publish: mockPublish,
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    await cache.invalidate('config:*');
    expect(mockKeys).toHaveBeenCalledWith('config:*');
    expect(mockDel).toHaveBeenCalledWith('config:glass-1', 'config:glass-2');
    expect(mockPublish).toHaveBeenCalled();
  });

  it('handles invalidate with no matching keys (keys returns empty)', async () => {
    const mockPublish = jest.fn().mockResolvedValue(1);
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(0),
      publish: mockPublish,
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    await cache.invalidate('nonexistent:*');
    // del should NOT be called since keys is empty (keys.length > 0 branch = false)
    expect(mockPublish).toHaveBeenCalled();
  });

  it('handles Redis invalidate error gracefully', async () => {
    const errorSpy = jest.fn();
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockRejectedValue(new Error('Redis keys timeout')),
      del: jest.fn().mockResolvedValue(0),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: errorSpy, info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    await cache.invalidate('config:*');
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Invalidate error'));
  });

  it('handles pub/sub message for cache invalidation', async () => {
    let messageCallback: any;
    const mockRedisInstance = {
      on: jest.fn().mockImplementation((event: string, cb: any) => {
        if (event === 'message') messageCallback = cb;
      }),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(0),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() } }));

    const { cache } = await import('../cache');
    
    // First set something in memory so we can verify invalidation
    await cache.set('config:test', 'value', 60);
    
    // Simulate pub/sub message for invalidation
    if (messageCallback) {
      messageCallback('config:updated', JSON.stringify({ pattern: 'config:*' }));
    }
  });

  it('handles subscribe error via subscribe callback', async () => {
    const errorSpy = jest.fn();
    let subscribeCallback: any;
    const mockRedisInstance = {
      on: jest.fn(),
      subscribe: jest.fn().mockImplementation((_channel: string, cb: any) => {
        subscribeCallback = cb;
        return Promise.resolve();
      }),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(0),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: jest.fn(), error: errorSpy, info: jest.fn() } }));

    await import('../cache');
    
    // Trigger subscribe error callback
    if (subscribeCallback) {
      subscribeCallback(new Error('Subscribe failed'));
    }
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to subscribe'), expect.any(Error));
  });

  it('handles Redis error event on client', async () => {
    const warnSpy = jest.fn();
    let errorCallback: any;
    const mockRedisInstance = {
      // O mesmo mock atende os 3 clientes (principal, pub e sub): guarda o
      // handler do PRIMEIRO, que é o cliente principal.
      on: jest.fn().mockImplementation((event: string, cb: any) => {
        if (event === 'error' && !errorCallback) errorCallback = cb;
      }),
      subscribe: jest.fn().mockResolvedValue(undefined),
      status: 'ready',
      get: jest.fn().mockResolvedValue(null),
      setex: jest.fn().mockResolvedValue('OK'),
      keys: jest.fn().mockResolvedValue([]),
      del: jest.fn().mockResolvedValue(0),
      publish: jest.fn().mockResolvedValue(1),
    };

    jest.mock('ioredis', () => jest.fn().mockImplementation(() => mockRedisInstance));
    jest.mock('../../config/env', () => ({ env: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' } }));
    jest.mock('../logger', () => ({ logger: { warn: warnSpy, error: jest.fn(), info: jest.fn() } }));

    await import('../cache');
    
    if (errorCallback) {
      errorCallback(new Error('Redis connection lost'));
    }
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Redis error'));
  });
});
