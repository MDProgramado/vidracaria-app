import Queue from 'bull';
import { env } from './env';
import { logger } from '../shared/logger';

let pdfQueue: Queue.Queue | null = null;
let imageQueue: Queue.Queue | null = null;

if (env.REDIS_URL) {
  try {
    pdfQueue = new Queue('pdf-generation', env.REDIS_URL, {
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      }
    });

    pdfQueue.on('error', (error) => {
      logger.error(`[Bull] Error in pdf-generation queue: ${error.message}`);
    });

    pdfQueue.on('failed', (job, err) => {
      logger.error(`[Bull] Job ${job.id} failed: ${err.message}`);
    });

    logger.info('[Bull] PDF Generation Queue initialized');

    // Fila assíncrona de geração de previews (Fonte 2 — edição de imagem).
    try {
      imageQueue = new Queue('image-generation', env.REDIS_URL, {
        defaultJobOptions: {
          attempts: 2,
          backoff: {
            type: 'exponential',
            delay: 3000,
          },
          removeOnComplete: true,
          removeOnFail: false,
        },
      });

      imageQueue.on('error', (error) => {
        logger.error(`[Bull] Error in image-generation queue: ${error.message}`);
      });

      imageQueue.on('failed', (job, err) => {
        logger.error(`[Bull] Image job ${job.id} failed: ${err.message}`);
      });

      logger.info('[Bull] Image Generation Queue initialized');
    } catch (err) {
      logger.warn('[Bull] Failed to initialize image queue. Geração de imagem desabilitada.');
    }
  } catch (err) {
    logger.warn('[Bull] Failed to initialize queue. Fallback to synchronous mode.');
  }
} else {
  if (env.NODE_ENV === 'production') {
    logger.error('[Bull] REDIS_URL not configured in production! Queue is required. Running in synchronous mode (NOT RECOMMENDED).');
  } else if (env.NODE_ENV !== 'test') {
    logger.warn('[Bull] REDIS_URL not configured. Fallback to synchronous mode.');
  }
  // Em test: silêncio total
}

export { pdfQueue, imageQueue };
