import { Router } from 'express';
import { gdprController } from './gdpr.controller';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();

// Cliente/Público pode solicitar deleção (ex: através do site ou admin pode lançar)
router.post('/request-deletion', gdprController.requestDeletion);

// Admin: listar solicitações, processar e rejeitar
router.get('/requests', authenticate, authorize(['ADMIN']), gdprController.getRequests);
router.post('/process-deletion/:id', authenticate, authorize(['ADMIN']), gdprController.processDeletion);
router.post('/process/:id', authenticate, authorize(['ADMIN']), gdprController.processDeletion);
router.post('/reject-deletion/:id', authenticate, authorize(['ADMIN']), gdprController.rejectDeletion);
router.post('/reject/:id', authenticate, authorize(['ADMIN']), gdprController.rejectDeletion);

export default router;
