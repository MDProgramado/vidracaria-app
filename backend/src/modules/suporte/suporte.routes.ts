/**
 * Rotas do suporte da plataforma para o lado da vidraçaria (seção 7.7 do desenho).
 * - POST /sair: fecha o acesso de suporte do token. Fora do suporte, não faz nada.
 * - GET /acessos: os acessos de suporte dos últimos 30 dias, para o aviso do painel inicial.
 */
import { NextFunction, Response, Router } from 'express';
import { AuthRequest, authenticate } from '../../middleware/auth';
import { acessosDosUltimos30Dias, encerrarAcessoDeSuporte } from '../plataforma/acessoDeSuporte';

const router = Router();

router.use(authenticate);

router.post('/sair', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (req.user?.supportBy && req.user.acessoId) await encerrarAcessoDeSuporte(req.user.acessoId);
    res.status(204).end();
  } catch (erro) {
    next(erro);
  }
});

router.get('/acessos', async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    res.json(await acessosDosUltimos30Dias());
  } catch (erro) {
    next(erro);
  }
});

export default router;
