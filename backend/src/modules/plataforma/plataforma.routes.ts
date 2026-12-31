import { Router } from 'express';
import { loginPlataformaRateLimiter } from '../../middleware/rateLimit';
import { adminLogado, autenticarPlataforma, loginDaPlataforma } from './plataforma.auth';

const router = Router();

router.post('/login', loginPlataformaRateLimiter, loginDaPlataforma);

// Daqui para baixo, só com o token da plataforma.
router.use(autenticarPlataforma);

router.get('/eu', adminLogado);

export default router;
