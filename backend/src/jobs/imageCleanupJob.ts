import cron from 'node-cron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { logger } from '../shared/logger';

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
const RAW_DIR = path.join(UPLOADS_DIR, 'raw');

/**
 * Job para limpar imagens originais ("raw") após 30 dias de retenção.
 * Limpa arquivos criados há mais de 30 dias para otimizar espaço de disco.
 */
export function startImageCleanupJob() {
  // Roda todo domingo às 02:00 da manhã
  cron.schedule('0 2 * * 0', async () => {
    logger.info('[ImageCleanupJob] Iniciando limpeza semanal de imagens raw antigas...');
    try {
      const files = await fs.readdir(RAW_DIR);
      const now = Date.now();
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      let deletedCount = 0;

      for (const file of files) {
        const filePath = path.join(RAW_DIR, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtimeMs > THIRTY_DAYS_MS) {
          await fs.unlink(filePath);
          deletedCount++;
        }
      }

      logger.info(`[ImageCleanupJob] Concluído. ${deletedCount} imagens raw deletadas.`);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        logger.info('[ImageCleanupJob] Pasta raw não existe. Pulando.');
      } else {
        logger.error(`[ImageCleanupJob] Erro durante a limpeza: ${error.message}`);
      }
    }
  });
}
