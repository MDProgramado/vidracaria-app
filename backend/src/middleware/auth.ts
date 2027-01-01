import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { asyncContext } from '../shared/asyncContext';
import { companyIsActive } from '../shared/companyStatus';
import { TEMPLATE_COMPANY_ID } from '../shared/companies';
import { EmpresaBloqueadaError } from '../shared/errors';
import { env } from '../config/env';
import { acessoDeSuporteAberto, registrarGravacaoDoSuporte } from './suporte';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
    teamMemberId?: string;
    companyId: string;
    /** Ainda com a senha temporária (etapa 5). */
    trocarSenha?: boolean;
    /** Acesso de suporte (etapa 6): o admin da plataforma e a linha de platform_access_logs. */
    supportBy?: string;
    acessoId?: string;
  };
}

type TokenPayload = {
  userId: string;
  role: string;
  teamMemberId?: string;
  companyId?: string;
  scope?: 'platform';
  trocarSenha?: boolean;
  supportBy?: string;
  acessoId?: string;
};

/** Com a senha temporária, só estas rotas abrem (etapa 5). */
const ROTAS_DA_TROCA_DE_SENHA = ['/api/auth/me', '/api/auth/logout', '/api/auth/trocar-senha'];

type UsuarioDoToken = NonNullable<AuthRequest['user']>;

/** O usuário de empresa do token, ou `null` se o token não serve aqui. */
function lerTokenDeEmpresa(token: string): UsuarioDoToken | null {
  // Token fixo dos testes automatizados. SÓ vale com NODE_ENV=test: em
  // qualquer outro ambiente ele daria acesso de ADMIN a quem lesse o código.
  if (env.NODE_ENV === 'test' && token.trim() === 'DUMMY_TOKEN_FOR_TESTS') {
    return { userId: 'test-user-id', role: 'ADMIN', companyId: TEMPLATE_COMPANY_ID };
  }
  let decoded: TokenPayload;
  try {
    decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
  // Token emitido antes de existir empresa no token: 401 faz o frontend
  // renovar, e a renovação emite um token novo com a empresa.
  // O token do painel da plataforma (etapa 5) também não serve aqui.
  if (!decoded.companyId || decoded.scope === 'platform') {
    return null;
  }
  return {
    userId: decoded.userId,
    role: decoded.role,
    teamMemberId: decoded.teamMemberId,
    companyId: decoded.companyId,
    ...(decoded.trocarSenha ? { trocarSenha: true } : {}),
    ...(decoded.supportBy ? { supportBy: decoded.supportBy, acessoId: decoded.acessoId } : {}),
  };
}

/**
 * Responde e devolve `true` quando a requisição não segue: acesso de suporte
 * encerrado ou vencido (401), ou empresa bloqueada (403).
 */
async function barrarAcesso(user: UsuarioDoToken, res: Response): Promise<boolean> {
  if (user.supportBy && !(user.acessoId && (await acessoDeSuporteAberto(user.companyId, user.acessoId)))) {
    res.status(401).json({ error: 'O acesso de suporte terminou.' });
    return true;
  }
  if (!(await companyIsActive(user.companyId))) {
    const erro = new EmpresaBloqueadaError();
    res.status(erro.statusCode).json({ error: erro.message, code: erro.code });
    return true;
  }
  return false;
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token não fornecido' });
    return;
  }

  const token = authHeader.split(' ')[1];

  const user = lerTokenDeEmpresa(token);
  if (!user) {
    res.status(401).json({ error: 'Token inválido ou expirado' });
    return;
  }

  if (user.trocarSenha && !ROTAS_DA_TROCA_DE_SENHA.includes(req.originalUrl.split('?')[0])) {
    res.status(403).json({ error: 'Troque a senha para continuar.', code: 'TROCAR_SENHA' });
    return;
  }

  try {
    if (await barrarAcesso(user, res)) return;
  } catch (error) {
    next(error);
    return;
  }

  req.user = user;
  const context = asyncContext.getStore();
  if (context) {
    context.userId = user.userId;
    context.companyId = user.companyId;
    if (user.supportBy) context.supportBy = user.supportBy;
  }
  registrarGravacaoDoSuporte(req, res);
  next();
};

export const authorize = (roles: string[]) => {
  const upperRoles = roles.map(r => r.toUpperCase());
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const userRole = req.user?.role?.toUpperCase();
    if (!req.user || !userRole || !upperRoles.includes(userRole)) {
      res.status(403).json({ error: 'Acesso negado: privilégios insuficientes' });
      return;
    }
    next();
  };
};
