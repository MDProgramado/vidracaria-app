import { Router } from 'express';
import { auditController } from './audit.controller';
import { authenticate, authorize } from '../../middleware/auth';

const router = Router();

router.use(authenticate);
router.use(authorize(['admin']));

router.get('/', (req, res, next) => auditController.getLogs(req, res, next));

export default router;
