import { Router } from 'express';
import { budgetController } from './budgets.controller';
import { parseRateLimiter } from '../../middleware/rateLimit';
import { auditMiddleware } from '../../middleware/audit';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();
router.use(authenticate);
router.use(authorize(['ADMIN', 'GERENTE', 'VENDEDOR']));

router.post('/parse', parseRateLimiter, budgetController.parse.bind(budgetController));
router.get('/', budgetController.list.bind(budgetController));
router.get('/:id', budgetController.getOne.bind(budgetController));
router.put('/:id', auditMiddleware('budgets', 'budgets'), budgetController.update.bind(budgetController));
router.put('/:id/status', auditMiddleware('budgets', 'budgets'), budgetController.updateStatus.bind(budgetController));
router.post('/:id/approve', auditMiddleware('budgets', 'budgets'), budgetController.approve.bind(budgetController));
router.get('/:id/pdf', budgetController.getPdf.bind(budgetController));
router.get('/:id/pdf/status', budgetController.getPdfStatus.bind(budgetController));

export default router;
