import { Router } from 'express';
import { dashboardController } from './dashboard.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { cacheRoute } from '../../middleware/cache';

const router = Router();

// Proteção RBAC: Apenas ADMIN e GERENTE
router.use(authenticate);
router.use(authorize(['ADMIN', 'GERENTE']));

// Endpoints do Dashboard com cache de 1 hora
router.get('/summary', cacheRoute('dashboard:summary', 3600), dashboardController.getSummary);
router.get('/revenue-chart', cacheRoute('dashboard:revenue', 3600), dashboardController.getRevenueChart);
router.get('/top-products', cacheRoute('dashboard:top_products', 3600), dashboardController.getTopProducts);
router.get('/pending-payments', cacheRoute('dashboard:pending_payments', 3600), dashboardController.getPendingPayments);
router.get('/pricing-insights', dashboardController.getPricingInsights);
router.get('/pricing-insights/excel', dashboardController.getPricingExcel);
router.get('/frequent-budgets', dashboardController.getFrequentBudgets);

export default router;
