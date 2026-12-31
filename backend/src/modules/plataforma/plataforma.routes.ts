import { Router } from 'express';
import { loginPlataformaRateLimiter } from '../../middleware/rateLimit';
import { healthController } from '../health/health.controller';
import { empresasController } from './empresas.controller';
import { adminLogado, autenticarPlataforma, loginDaPlataforma } from './plataforma.auth';

const router = Router();

router.post('/login', loginPlataformaRateLimiter, loginDaPlataforma);

// Daqui para baixo, só com o token da plataforma.
router.use(autenticarPlataforma);

router.get('/eu', adminLogado);

// Saúde do sistema (seção 7.5 do desenho).
router.get('/saude', (req, res, next) => healthController.getDetailedHealth(req, res, next));
router.get('/saude/metricas', (req, res) => healthController.getMetrics(req, res));

// Vidraçarias.
router.get('/empresas', empresasController.listar);
router.post('/empresas', empresasController.cadastrar);
router.post('/empresas/:id/bloquear', empresasController.bloquear);
router.post('/empresas/:id/desbloquear', empresasController.desbloquear);
router.post('/empresas/:id/suporte', empresasController.entrarParaSuporte);

export default router;
