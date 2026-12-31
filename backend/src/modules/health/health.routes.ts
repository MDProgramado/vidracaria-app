import { Router } from 'express';
import { healthController } from './health.controller';
import { autenticarPlataforma } from '../plataforma/plataforma.auth';

const router = Router();

// Rota pública para balanceadores de carga
router.get('/', (req, res, next) => healthController.getHealth(req, res, next));

// Saúde detalhada: rota da plataforma, não das empresas (etapa 4).
router.use(autenticarPlataforma);

router.get('/detailed', (req, res, next) => healthController.getDetailedHealth(req, res, next));
router.get('/metrics', (req, res) => healthController.getMetrics(req, res));

export default router;
