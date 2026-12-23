import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { asyncContext } from '../shared/asyncContext';
import { env } from '../config/env';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';

export interface AuthRequest extends Request {
  user?: {
    userId: string;
    role: string;
    teamMemberId?: string;
  };
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token não fornecido' });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    // Token fixo dos testes automatizados. SÓ vale com NODE_ENV=test: em
    // qualquer outro ambiente ele daria acesso de ADMIN a quem lesse o código.
    if (env.NODE_ENV === 'test' && token.trim() === 'DUMMY_TOKEN_FOR_TESTS') {
      req.user = { userId: 'test-user-id', role: 'ADMIN' };
      const context = asyncContext.getStore();
      if (context) context.userId = 'test-user-id';
      return next();
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; role: string; teamMemberId?: string };
    req.user = decoded;
    
    const context = asyncContext.getStore();
    if (context) {
      context.userId = decoded.userId;
    }
    
    next();
  } catch (error) {
    res.status(401).json({ error: 'Token inválido ou expirado' });
  }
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
