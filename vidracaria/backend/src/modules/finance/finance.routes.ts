import { Router } from 'express';
import { financeController } from './finance.controller';

const router = Router();

router.get('/receivable', financeController.getReceivables);
router.get('/receivable/summary', financeController.getSummary);
router.post('/payments', financeController.registerPayment);
router.post('/send-bill/:orderId', financeController.sendBill);

export default router;
