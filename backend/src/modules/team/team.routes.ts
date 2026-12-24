import { Router } from 'express';
import { teamController } from './team.controller';

const router = Router();

router.get('/', teamController.list);
router.post('/', teamController.create);
router.put('/:id', teamController.update);
router.delete('/:id', teamController.softDelete);

export default router;
