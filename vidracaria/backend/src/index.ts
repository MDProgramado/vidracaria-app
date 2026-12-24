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
  // Segurança de boot: Verifica se há admin com senha fraca
  try {
    const adminUser = await db('users').where({ role: 'ADMIN' }).first();
    if (adminUser) {
      const isWeakPassword = await bcrypt.compare('admin123', adminUser.password_hash);
      if (isWeakPassword) {
        if (env.NODE_ENV === 'production') {
          logger.warn('⚠️ ALERTA CRÍTICO: Usuário ADMIN está usando a senha padrão "admin123". TROQUE IMEDIATAMENTE.');
        } else {
          logger.warn('Atenção: Usuário ADMIN está usando a senha padrão "admin123".');
        }
      }
    }
  } catch (err) {
    logger.warn('Aviso: Não foi possível checar a senha do admin no boot.', err);
  }

  const server = app.listen(PORT, () => {
    logger.info(`🚀 Backend running on port ${PORT} in ${env.NODE_ENV} mode`);

  // Agendamento cron: Executa diariamente às 02:00 da manhã (0 2 * * *)
  cron.schedule('0 2 * * *', async () => {
    logger.info('⏰ Executando agendamento cron diário de backup (02:00 AM)...');
    try {
      await BackupService.runBackup();
    } catch (err: any) {
      logger.error(`⏰ Erro na execução cron de backup: ${err?.message}`);
    }
  });

  logger.info('⏰ Agendador de backup automático registrado (02:00 AM todos os dias).');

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
