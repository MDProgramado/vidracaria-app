import { env } from './config/env';
import db from './config/database';
import bcrypt from 'bcrypt';

import cron from 'node-cron';
import app from './app';
import { BackupService } from './modules/maintenance/backup.service';
import './jobs/generatePdfJob'; // Initialize PDF Worker
import { startImageGenerationWorker } from './jobs/imageGenerationJob';
import { startImageCleanupJob } from './jobs/imageCleanupJob';
import { startDueDateAlertJob } from './modules/finance/dueDateAlert.service';
import { logger } from './shared/logger';

const PORT = env.PORT || 3001;

// Inicia o app e banco de dados
const startServer = async () => {
  // SeguranÃ§a de boot: Verifica se hÃ¡ admin com senha fraca
  try {
    const adminUser = await db('users').where({ role: 'ADMIN' }).first();
    if (adminUser) {
      const isWeakPassword = await bcrypt.compare('admin123', adminUser.password_hash);
      if (isWeakPassword) {
        if (env.NODE_ENV === 'production') {
          logger.warn('âš ï¸ ALERTA CRÃTICO: UsuÃ¡rio ADMIN estÃ¡ usando a senha padrÃ£o "admin123". TROQUE IMEDIATAMENTE.');
        } else {
          logger.warn('AtenÃ§Ã£o: UsuÃ¡rio ADMIN estÃ¡ usando a senha padrÃ£o "admin123".');
        }
      }
    }
  } catch (err) {
    logger.warn('Aviso: NÃ£o foi possÃ­vel checar a senha do admin no boot.', err);
  }

  const server = app.listen(PORT, () => {
    logger.info(`ðŸš€ Backend running on port ${PORT} in ${env.NODE_ENV} mode`);

  // Agendamento cron: Executa diariamente Ã s 02:00 da manhÃ£ (0 2 * * *)
  cron.schedule('0 2 * * *', async () => {
    logger.info('â° Executando agendamento cron diÃ¡rio de backup (02:00 AM)...');
    try {
      await BackupService.runBackup();
    } catch (err: any) {
      logger.error(`â° Erro na execuÃ§Ã£o cron de backup: ${err?.message}`);
    }
  });

  logger.info('â° Agendador de backup automÃ¡tico registrado (02:00 AM todos os dias).');

  // Inicializa job semanal de limpeza de imagens
  startImageCleanupJob();

  // Worker de geração de previews (Fonte 2)
  startImageGenerationWorker();

  // Alertas automáticos de vencimento (08:00 todos os dias)
  startDueDateAlertJob();
});

  // Handle graceful shutdown
  process.on('SIGTERM', () => {
    logger.info('SIGTERM signal received: closing HTTP server');
    server.close(() => {
      logger.info('HTTP server closed');
    });
  });
};

startServer();
