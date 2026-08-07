import { Request, Response, NextFunction } from 'express';
import { BackupService } from './backup.service';
import { logger } from '../../shared/logger';

export class BackupController {
  /**
   * POST /api/maintenance/backup
   * Dispara a execução manual do backup (Protegido por Admin)
   */
  public async triggerBackup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      logger.info('[BackupController] Recebida solicitação de disparo manual de backup por admin');
      const result = await BackupService.runBackup();
      
      if (result.status === 'ERROR') {
        res.status(500).json({
          message: 'Falha ao executar o backup manual.',
          status: result,
        });
        return;
      }

      res.status(200).json({
        message: 'Backup executado com sucesso.',
        status: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/maintenance/backup/status
   * Retorna as informações e o status do último backup realizado
   */
  public async getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = BackupService.getStatus();
      res.status(200).json(status);
    } catch (error) {
      next(error);
    }
  }
}

export const backupController = new BackupController();
