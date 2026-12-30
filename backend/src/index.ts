import { env } from './config/env';
import app from './app';
import { avisarSenhaFracaDoAdmin } from './shared/senhaFracaDoAdmin';
import './jobs/generatePdfJob'; // Initialize PDF Worker
import { startImageGenerationWorker } from './jobs/imageGenerationJob';
import { startImageCleanupJob } from './jobs/imageCleanupJob';
import { startDueDateAlertJob } from './modules/finance/dueDateAlert.service';
import { logger } from './shared/logger';

const PORT = env.PORT || 3001;

// Inicia o app e banco de dados
const startServer = async () => {
  // Segurança de boot: avisa no log se algum ADMIN usa a senha padrão.
  try {
    await avisarSenhaFracaDoAdmin();
  } catch (err) {
    logger.warn('Aviso: Não foi possível checar a senha do admin no boot.', err);
  }

  const server = app.listen(PORT, () => {
    logger.info(`🚀 Backend running on port ${PORT} in ${env.NODE_ENV} mode`);

  // O backup do banco é o serviço db-backup do compose, com o superusuário:
  // com a trava do banco, um pg_dump com o usuário do app falharia (etapa 3b).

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
