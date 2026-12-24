import { HealthService } from '../health.service';
import db from '../../../config/database';
import Redis from 'ioredis';
import { S3Client } from '@aws-sdk/client-s3';

jest.mock('../../../config/database', () => {
  const mDb = jest.fn(() => mDb) as any;
  mDb.raw = jest.fn().mockResolvedValue({ rows: [] });
  return {
    __esModule: true,
    default: mDb
  };
});

jest.mock('ioredis');
jest.mock('@aws-sdk/client-s3');

describe('Health Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Database Check', () => {
    it('should return ok and response_ms if db is alive', async () => {
      (db.raw as jest.Mock).mockResolvedValueOnce({ rows: [] });
      const res = await HealthService.checkDatabase();
      expect(res.status).toBe('ok');
      expect(typeof res.response_ms).toBe('number');
    });

    it('should return error status and error message if db is down', async () => {
      (db.raw as jest.Mock).mockRejectedValueOnce(new Error('DB Connection Refused'));
      const res = await HealthService.checkDatabase();
      expect(res.status).toBe('error');
      expect(res.error).toBe('DB Connection Refused');
      expect(typeof res.response_ms).toBe('number');
    });
  });

  describe('Redis Check', () => {
    it('should return ok with warning if REDIS_URL not configured', async () => {
      const { env } = require('../../../config/env');
      const original = env.REDIS_URL;
      env.REDIS_URL = undefined;
      const res = await HealthService.checkRedis();
      expect(res.status).toBe('ok');
      expect(res.error).toContain('não configurado');
      env.REDIS_URL = original;
    });

    it('should return ok if redis is alive', async () => {
      const { env } = require('../../../config/env');
      const original = env.REDIS_URL;
      env.REDIS_URL = 'redis://localhost:6379';
      
      const mockPing = jest.fn().mockResolvedValue('PONG');
      (Redis as unknown as jest.Mock).mockImplementation(() => ({
        ping: mockPing,
        disconnect: jest.fn()
      }));

      const res = await HealthService.checkRedis();
      expect(res.status).toBe('ok');
      expect(typeof res.response_ms).toBe('number');
      expect(mockPing).toHaveBeenCalled();
      env.REDIS_URL = original;
    });

    it('should return error if redis is down', async () => {
      const { env } = require('../../../config/env');
      const original = env.REDIS_URL;
      env.REDIS_URL = 'redis://localhost:6379';
      
      const mockPing = jest.fn().mockRejectedValue(new Error('Redis Timeout'));
      (Redis as unknown as jest.Mock).mockImplementation(() => ({
        ping: mockPing,
        disconnect: jest.fn()
      }));

      const res = await HealthService.checkRedis();
      expect(res.status).toBe('error');
      expect(res.error).toBe('Redis Timeout');
      env.REDIS_URL = original;
    });
  });

  describe('Storage Check', () => {
    it('should return ok if storage not configured', async () => {
      const { env } = require('../../../config/env');
      const origEnd = env.S3_ENDPOINT;
      const origKey = env.S3_ACCESS_KEY;
      env.S3_ENDPOINT = undefined;
      env.S3_ACCESS_KEY = undefined;
      const res = await HealthService.checkStorage();
      expect(res.status).toBe('ok');
      env.S3_ENDPOINT = origEnd;
      env.S3_ACCESS_KEY = origKey;
    });

    it('should return ok if storage is alive', async () => {
      const { env } = require('../../../config/env');
      const origEnd = env.S3_ENDPOINT;
      const origKey = env.S3_ACCESS_KEY;
      env.S3_ENDPOINT = 'http://minio:9000';
      env.S3_ACCESS_KEY = 'minio';

      (S3Client.prototype.send as jest.Mock).mockResolvedValueOnce({});
      
      const res = await HealthService.checkStorage();
      expect(res.status).toBe('ok');
      
      env.S3_ENDPOINT = origEnd;
      env.S3_ACCESS_KEY = origKey;
    });

    it('should return error if storage fails', async () => {
      const { env } = require('../../../config/env');
      const origEnd = env.S3_ENDPOINT;
      const origKey = env.S3_ACCESS_KEY;
      env.S3_ENDPOINT = 'http://minio:9000';
      env.S3_ACCESS_KEY = 'minio';

      (S3Client.prototype.send as jest.Mock).mockRejectedValueOnce(new Error('S3 Down'));
      
      const res = await HealthService.checkStorage();
      expect(res.status).toBe('error');
      expect(res.error).toBe('S3 Down');
      
      env.S3_ENDPOINT = origEnd;
      env.S3_ACCESS_KEY = origKey;
    });
  });

  describe('Cache & Response Format Check', () => {
    it('should return valid health check response format for cache', () => {
      const { cacheMetrics } = require('../../../shared/cache');
      cacheMetrics.hits = 10;
      cacheMetrics.misses = 10;
      const res = HealthService.checkCache();
      expect(res.status).toBe('ok');
      expect(res.metrics.ratio).toBe('50.00%');
    });

    it('should return valid health check response format for backup', () => {
      const res = HealthService.checkBackup();
      expect(res).toHaveProperty('status');
      expect(['ok', 'error']).toContain(res.status);
    });
  });
});
