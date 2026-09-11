import { Router } from 'express';
import { budgetImagesController } from './budgetImages.controller';
import { uploadMemoryMiddleware } from '../../middleware/upload';
import { authenticate, authorize } from '../../middleware/auth';
import { auditMiddleware } from '../../middleware/audit';

const router = Router();
router.use(authenticate);
router.use(authorize(['ADMIN', 'GERENTE', 'VENDEDOR']));

// ─── CATÁLOGO DE FOTOS DE REFERÊNCIA (FONTE 1) ───
router.get('/reference-photos', budgetImagesController.listReferencePhotos.bind(budgetImagesController));
router.post(
  '/reference-photos',
  uploadMemoryMiddleware.single('file'),
  auditMiddleware('reference-photos', 'reference_photos'),
  budgetImagesController.createReferencePhoto.bind(budgetImagesController)
);
router.put(
  '/reference-photos/:id',
  auditMiddleware('reference-photos', 'reference_photos'),
  budgetImagesController.updateReferencePhoto.bind(budgetImagesController)
);
router.delete(
  '/reference-photos/:id',
  auditMiddleware('reference-photos', 'reference_photos'),
  budgetImagesController.deleteReferencePhoto.bind(budgetImagesController)
);

// ─── IMAGEM POR ITEM (FONTE 2) ───
router.post(
  '/budget-items/:itemId/photo',
  uploadMemoryMiddleware.single('file'),
  auditMiddleware('budget_items', 'budget_items'),
  budgetImagesController.uploadBasePhoto.bind(budgetImagesController)
);
router.get(
  '/budget-items/:itemId/image-status',
  budgetImagesController.getItemImageStatus.bind(budgetImagesController)
);
router.post(
  '/budget-items/:itemId/image/approve',
  auditMiddleware('budget_items', 'budget_items'),
  budgetImagesController.approveItemImage.bind(budgetImagesController)
);
router.post(
  '/budget-items/:itemId/image/reject',
  auditMiddleware('budget_items', 'budget_items'),
  budgetImagesController.rejectItemImage.bind(budgetImagesController)
);

// Pendências de aprovação de um orçamento (bloqueiam exportação).
router.get(
  '/budgets/:id/image-pendings',
  budgetImagesController.listBudgetPendings.bind(budgetImagesController)
);

export default router;