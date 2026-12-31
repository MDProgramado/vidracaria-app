import { Router } from 'express';
import { healthController } from './health.controller';

const router = Router();

// Rota pública para balanceadores de carga. A saúde detalhada e as métricas
// ficam no painel da plataforma (/api/plataforma/saude, etapa 5).
router.get('/', (req, res, next) => healthController.getHealth(req, res, next));

export default router;
