import db from '../../config/database';
import { S3Client, ListBucketsCommand } from '@aws-sdk/client-s3';
import Redis from 'ioredis';
import { BackupService } from '../maintenance/backup.service';
import { logger } from '../../shared/logger';
import { env } from '../../config/env';

export interface HealthCheckResult {
  status: 'ok' | 'error';
  response_ms?: number;
  last_run?: string;
  error?: string;
  metrics?: any;
}

export class HealthService {
  public static checkCache(): HealthCheckResult {
    const { cacheMetrics } = require('../../shared/cache');
    return {
      status: 'ok',
      metrics: {
        hits: cacheMetrics.hits,
        misses: cacheMetrics.misses,
        ratio: cacheMetrics.hits + cacheMetrics.misses > 0 
          ? ((cacheMetrics.hits / (cacheMetrics.hits + cacheMetrics.misses)) * 100).toFixed(2) + '%' 
          : '0%'
      }
    };
  }
  /**
   * Verifica conexão com o banco de dados
   */
  public static async checkDatabase(): Promise<HealthCheckResult> {
    const start = Date.now();
    try {
      await db.raw('SELECT 1');
      return { status: 'ok', response_ms: Date.now() - start };
    } catch (error: any) {
      logger.error(`[HealthService] Database check failed: ${error.message}`);
      return { status: 'error', response_ms: Date.now() - start, error: error.message };
    }
  }

  /**
   * Verifica conexão com Redis (se configurado)
   */
  public static async checkRedis(): Promise<HealthCheckResult> {
    const start = Date.now();
    if (!env.REDIS_URL) {
      return { status: 'ok', response_ms: 0, error: 'Redis não configurado' };
    }

    try {
      const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1, commandTimeout: 2000 });
      await redis.ping();
      redis.disconnect();
      return { status: 'ok', response_ms: Date.now() - start };
    } catch (error: any) {
      logger.error(`[HealthService] Redis check failed: ${error.message}`);
      return { status: 'error', response_ms: Date.now() - start, error: error.message };
    }
  }

  /**
   * Verifica conexão com S3/MinIO (se configurado)
   */
  public static async checkStorage(): Promise<HealthCheckResult> {
    const start = Date.now();
    if (!env.S3_ENDPOINT && !env.S3_ACCESS_KEY) {
      return { status: 'ok', response_ms: 0, error: 'S3 não configurado' };
    }

    try {
      const s3Client = new S3Client({
        region: env.S3_REGION || 'us-east-1',
        endpoint: env.S3_ENDPOINT,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY || '',
          secretAccessKey: env.S3_SECRET_KEY || '',
        },
        forcePathStyle: true,
      });

      await s3Client.send(new ListBucketsCommand({}));
      return { status: 'ok', response_ms: Date.now() - start };
    } catch (error: any) {
      logger.error(`[HealthService] Storage check failed: ${error.message}`);
      return { status: 'error', response_ms: Date.now() - start, error: error.message };
    }
  }

  /**
   * Verifica status do Backup
   */
  public static checkBackup(): HealthCheckResult {
    const backupHealth = BackupService.checkHealth();
    return {
      status: backupHealth.healthy ? 'ok' : 'error',
      last_run: backupHealth.hoursSinceLastBackup !== null 
        ? new Date(Date.now() - backupHealth.hoursSinceLastBackup * 60 * 60 * 1000).toISOString()
        : 'N/A',
      error: backupHealth.alert || undefined
    };
  }
}
