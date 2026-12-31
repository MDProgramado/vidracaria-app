import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { asyncContext } from '../shared/asyncContext';
import { companyIsActive } from '../shared/companyStatus';
import { TEMPLATE_COMPANY_ID } from '../shared/companies';
import { EmpresaBloqueadaError } from '../shared/errors';
import { env } from '../config/env';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
    teamMemberId?: string;
    companyId: string;
    /** Só o token do painel da plataforma (etapa 5) tem. */
    scope?: 'platform';
  };
}

type TokenPayload = { userId: string; role: string; teamMemberId?: string; companyId?: string; scope?: 'platform' };

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token não fornecido' });
    return;
  }

  const token = authHeader.split(' ')[1];

  let user: NonNullable<AuthRequest['user']>;
  try {
    // Token fixo dos testes automatizados. SÓ vale com NODE_ENV=test: em
    // qualquer outro ambiente ele daria acesso de ADMIN a quem lesse o código.
    if (env.NODE_ENV === 'test' && token.trim() === 'DUMMY_TOKEN_FOR_TESTS') {
      user = { userId: 'test-user-id', role: 'ADMIN', companyId: TEMPLATE_COMPANY_ID };
    } else {
      const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
      // Token emitido antes de existir empresa no token: 401 faz o frontend
      // renovar, e a renovação emite um token novo com a empresa.
      if (!decoded.companyId) {
        res.status(401).json({ error: 'Token inválido ou expirado' });
        return;
      }
      user = { ...decoded, companyId: decoded.companyId };
    }
  } catch (error) {
    res.status(401).json({ error: 'Token inválido ou expirado' });
    return;
  }

  try {
    if (!(await companyIsActive(user.companyId))) {
      const erro = new EmpresaBloqueadaError();
      res.status(erro.statusCode).json({ error: erro.message, code: erro.code });
      return;
    }
  } catch (error) {
    next(error);
    return;
  }

  req.user = user;
  const context = asyncContext.getStore();
  if (context) {
    context.userId = user.userId;
    context.companyId = user.companyId;
  }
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
