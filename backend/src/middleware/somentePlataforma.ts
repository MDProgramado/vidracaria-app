import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';

/**
 * Rotas da plataforma, não de uma empresa: backup do banco e saúde detalhada
 * (seção 7.5 do desenho). Só um token com `scope: 'platform'` passa; esse
 * token nasce no painel da plataforma (etapa 5). Para qualquer usuário de
 * empresa a rota não existe: 404. Vai depois do `authenticate`, então sem
 * token a resposta continua 401.
 */
export function somentePlataforma(req: AuthRequest, res: Response, next: NextFunction): void {
  if (req.user?.scope !== 'platform') {
    res.status(404).json({ error: 'Não encontrado' });
    return;
  }
  next();
}
