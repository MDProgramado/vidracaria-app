import { Router } from 'express';
import { healthController } from './health.controller';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();

// Rota pública para balanceadores de carga
router.get('/', (req, res, next) => healthController.getHealth(req, res, next));

// Rotas detalhadas apenas para administradores
router.use(authenticate);
router.use(authorize(['admin']));

router.get('/detailed', (req, res, next) => healthController.getDetailedHealth(req, res, next));
router.get('/metrics', (req, res) => healthController.getMetrics(req, res));

export default router;
