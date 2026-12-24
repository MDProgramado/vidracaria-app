import { Router } from 'express';
import { scheduleController } from './schedule.controller';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();
router.use(authenticate);

// Todos os perfis logados podem VER a agenda, mas o controller filtrará para INSTALADORES
router.get('/', authorize(['ADMIN', 'GERENTE', 'VENDEDOR', 'INSTALADOR']), scheduleController.list);
router.get('/pending', authorize(['ADMIN', 'GERENTE', 'VENDEDOR', 'INSTALADOR']), scheduleController.getPendingTasks);
router.get('/conflicts', authorize(['ADMIN', 'GERENTE', 'VENDEDOR']), scheduleController.checkConflicts);
// Apenas gerência e vendas podem CRIAR/EDITAR a agenda diretamente
const editRoles = authorize(['ADMIN', 'GERENTE', 'VENDEDOR']);
router.post('/', editRoles, scheduleController.create);
router.put('/:id', editRoles, scheduleController.update);
router.put('/:id/move', editRoles, scheduleController.move);
router.delete('/:id', editRoles, scheduleController.remove);

export default router;
