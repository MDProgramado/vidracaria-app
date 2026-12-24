import { Router } from 'express';
import { backupController } from './backup.controller';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();

// Todas as rotas de manutenção exigem autenticação
router.use(authenticate);

// Disparar backup manualmente (somente administradores)
router.post('/backup', authorize(['ADMIN']), (req, res, next) => backupController.triggerBackup(req, res, next));

// Obter status do último backup e logs (autenticado)
router.get('/backup/status', (req, res, next) => backupController.getStatus(req, res, next));

export default router;
