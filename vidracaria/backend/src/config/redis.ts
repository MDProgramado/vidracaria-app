import Redis from 'ioredis';
import { logger } from '../shared/logger';
import { env } from './env';

// Obter URL do Redis ou configurações fallback
const redisUrl = env.REDIS_URL || 'redis://localhost:6379';

const redisClient = env.NODE_ENV === 'test'
  ? new Redis({ lazyConnect: true })
  : new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 3,
    });

if (env.NODE_ENV !== 'test') {
  redisClient.on('error', (err) => {
    logger.error('Erro na conexão com Redis:', err);
  });

  redisClient.on('connect', () => {
    logger.info('Conectado ao Redis com sucesso');
  });
}

export { redisClient };
