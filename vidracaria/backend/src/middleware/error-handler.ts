import { Request, Response, NextFunction } from 'express';
import { logger } from '../shared/logger';
import { env } from '../config/env';

/**
 * Global error handler middleware.
 * Conforme SDD Seção 12.2 - Estrutura de Respostas API (formato de erro).
 * Conforme Governança ANTI-013 - Nunca esconder erros.
 * Em produção, stack traces são sanitizados (Gov G.4 - Rule security-003).
 */
export function errorHandler(
  err: Error & { statusCode?: number; code?: string; details?: unknown[] },
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';

  logger.error(`[${code}] ${err.message}`, { stack: err.stack });

  res.status(statusCode).json({
    error: {
      code,
      message: err.message || 'Erro interno do servidor',
      ...(env.NODE_ENV !== 'production' && { stack: err.stack }),
      ...(err.details && { details: err.details }),
    },
  });
}
