import { Router } from 'express';
import { backupController } from './backup.controller';
import { authenticate } from '../../middleware/auth';
import { somentePlataforma } from '../../middleware/somentePlataforma';

const router = Router();

// Backup do banco: rota da plataforma, não das empresas (etapa 4).
router.use(authenticate);
router.use(somentePlataforma);

// Disparar backup manualmente
router.post('/backup', (req, res, next) => backupController.triggerBackup(req, res, next));

// Obter status do último backup e logs
router.get('/backup/status', (req, res, next) => backupController.getStatus(req, res, next));

export default router;
