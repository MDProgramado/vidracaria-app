import { Router } from 'express';
import { visitsController } from './visits.controller';
import { uploadMemoryMiddleware } from '../../middleware/upload';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();
router.use(authenticate);

// Vendedores e Gerentes agendam. Instalador apenas vê e mede.
const editRoles = authorize(['ADMIN', 'GERENTE', 'VENDEDOR']);
const allRoles = authorize(['ADMIN', 'GERENTE', 'VENDEDOR', 'INSTALADOR']);

router.post('/schedule', editRoles, visitsController.schedule);
router.get('/budget/:budgetId', allRoles, visitsController.getByBudget);
// Budget ID passed in the param
router.post('/:id/measure', allRoles, uploadMemoryMiddleware.array('photos', 5), visitsController.registerMeasurement);

export default router;
