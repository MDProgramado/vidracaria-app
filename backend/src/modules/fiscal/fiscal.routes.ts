import { Router } from 'express';
import { fiscalController } from './fiscal.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { uploadCertificateMiddleware } from '../../middleware/upload';

const router = Router();

const adminOrManager = authorize(['ADMIN', 'GERENTE']);

// ─── Config fiscal ───────────────────────────────────────────────────────────
router.get('/config', authenticate, adminOrManager, fiscalController.getConfig);
router.put('/config', authenticate, adminOrManager, fiscalController.upsertConfig);
router.post(
  '/config/test-certificate',
  authenticate,
  adminOrManager,
  fiscalController.testCertificate
);
router.post(
  '/config/upload-certificate',
  authenticate,
  adminOrManager,
  uploadCertificateMiddleware.single('certificate'),
  fiscalController.uploadCertificate
);

// ─── Status de validação (para habilitar/desabilitar botão "Emitir Nota") ────
router.get(
  '/config/validation',
  authenticate,
  authorize(['ADMIN', 'GERENTE', 'VENDEDOR']),
  fiscalController.getValidationStatus
);

// ─── Notas fiscais ───────────────────────────────────────────────────────────
router.get('/invoices', authenticate, adminOrManager, fiscalController.listInvoices);
router.post('/invoices', authenticate, adminOrManager, fiscalController.createInvoice);
router.delete(
  '/invoices/:id',
  authenticate,
  adminOrManager,
  fiscalController.cancelInvoice
);

export default router;
