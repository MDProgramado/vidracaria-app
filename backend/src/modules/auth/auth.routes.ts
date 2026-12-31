import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authenticate } from '../../middleware/auth';
import { loginRateLimiter, refreshRateLimiter } from '../../middleware/rateLimit';

const router = Router();

router.post('/login', loginRateLimiter, AuthController.login);
router.post('/refresh', refreshRateLimiter, AuthController.refresh);
router.post('/logout', AuthController.logout);

// Protected routes
router.get('/me', authenticate, AuthController.getMe);
// O limite do login também vale aqui: a senha atual não pode ser adivinhada.
router.post('/trocar-senha', loginRateLimiter, authenticate, AuthController.trocarSenha);

export default router;
