import { Router } from 'express';
import { aiController } from './ai.controller';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();

// Somente usuários autenticados com acesso comercial podem registrar feedback
// ou visualizar o desempenho da IA.
router.use(authenticate);
router.use(authorize(['ADMIN', 'GERENTE', 'VENDEDOR']));

router.post('/feedback', aiController.feedback.bind(aiController));
router.get('/performance', aiController.performance.bind(aiController));

export default router;