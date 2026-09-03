import { Router } from 'express';
import { ordersController } from './orders.controller';

const router = Router();

router.post('/', ordersController.create);
router.get('/', ordersController.list);
router.get('/kanban', ordersController.kanban);
router.get('/:id', ordersController.getOne);
router.put('/:id/status', ordersController.updateStatus);
router.put('/:id/due-date', ordersController.updateDueDate);

// Purchase List Routes
router.post('/:id/purchase-list', ordersController.generatePurchaseList);
router.get('/:id/purchase-list', ordersController.getPurchaseList);
router.post('/:id/purchase-list/items', ordersController.addPurchaseItem);
router.delete('/:id/purchase-list/items/:itemId', ordersController.removePurchaseItem);
router.put('/:id/purchase-list/status', ordersController.updatePurchaseListStatus);

export default router;
