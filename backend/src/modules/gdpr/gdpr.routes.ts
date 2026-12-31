import { Router } from 'express';
import { gdprController } from './gdpr.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { pedidoLgpdRateLimiter } from '../../middleware/rateLimit';

const router = Router();

// Público, sem login: o link da vidraçaria (/privacidade/<id da empresa>).
// O pedido entra só nessa empresa (etapa 4).
router.get('/empresas/:companyId', (req, res, next) => gdprController.nomeDaEmpresa(req, res, next));
router.post('/empresas/:companyId/pedidos', pedidoLgpdRateLimiter, (req, res, next) =>
  gdprController.criarPedidoPublico(req, res, next),
);

// Admin: listar solicitações, processar e rejeitar
router.get('/requests', authenticate, authorize(['ADMIN']), gdprController.getRequests);
router.post('/requests/:id/vincular', authenticate, authorize(['ADMIN']), gdprController.vincularCliente);
router.post('/process-deletion/:id', authenticate, authorize(['ADMIN']), gdprController.processDeletion);
router.post('/process/:id', authenticate, authorize(['ADMIN']), gdprController.processDeletion);
router.post('/reject-deletion/:id', authenticate, authorize(['ADMIN']), gdprController.rejectDeletion);
router.post('/reject/:id', authenticate, authorize(['ADMIN']), gdprController.rejectDeletion);

export default router;
