import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../shared/logger';
import { env } from '../config/env';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  logger.error('Error in request pipeline:', err);

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Erro de validação',
      details: err.errors
    });
    return;
  }

  // Se for um erro que lançamos com throw new Error('mensagem')
  if (err instanceof Error && err.message) {
    // Definimos 400 por padrão para erros de regra de negócio, a não ser que tenhamos um custom error class
    const status = err.message.includes('não encontrado') ? 404 : 
                   err.message.includes('inválido') || err.message.includes('expirado') ? 401 : 400;
                   
    res.status(status).json({
      error: err.message
    });
    return;
  }

  res.status(500).json({
    error: 'Internal Server Error',
    message: env.NODE_ENV === 'development' ? err.message : undefined
  });
};
