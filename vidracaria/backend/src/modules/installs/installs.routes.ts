import { Router } from 'express';
import { installsController } from './installs.controller';
import { uploadMemoryMiddleware } from '../../middleware/upload';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();
router.use(authenticate);
router.use(authorize(['ADMIN', 'GERENTE', 'INSTALADOR']));

router.post(
  '/:orderId/complete',
  uploadMemoryMiddleware.fields([
    { name: 'photos', maxCount: 5 },
    { name: 'signature', maxCount: 1 }
  ]),
  installsController.completeInstall
);

export default router;
