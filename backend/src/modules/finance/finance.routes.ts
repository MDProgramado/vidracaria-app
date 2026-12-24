import { Router } from 'express';
import { financeController } from './finance.controller';

const router = Router();

router.get('/receivable', financeController.getReceivables);
router.get('/receivable/summary', financeController.getSummary);
router.get('/history', financeController.getHistory);
router.get('/overview', financeController.getOverview);
router.get('/paid', financeController.getPaidAccounts);
router.post('/payments', financeController.registerPayment);
router.post('/send-bill/:orderId', financeController.sendBill);

// Report generation
router.post('/report/pdf', financeController.generateReportPdf);
router.post('/report/excel', financeController.generateReportExcel);

export default router;
