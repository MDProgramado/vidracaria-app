import { Request, Response, NextFunction } from 'express';
import db from '../config/database';
import { asyncContext } from '../shared/asyncContext';
import { logger } from '../shared/logger';

export const auditMiddleware = (entityName: string, tableName: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'PUT' && req.method !== 'PATCH' && req.method !== 'DELETE') {
      return next();
    }

    const entityId = req.params.id;
    if (!entityId) {
      return next();
    }

    try {
      // Pega o valor antigo antes da alteração
      const oldRecord = await db(tableName).where('id', entityId).first();
      const oldValues = oldRecord ? JSON.stringify(oldRecord) : null;
      const context = asyncContext.getStore();
      const userId = context?.userId || (req as any).user?.id || null;

      // Intercepta a resposta para gravar o log apenas se a requisição for sucesso
      const originalJson = res.json;
      res.json = function (body) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          // Loga a auditoria assincronamente
          const newValues = JSON.stringify(body);
          
          db('audit_logs').insert({
            user_id: userId,
            action: req.method,
            entity: entityName,
            entity_id: entityId,
            old_values: oldValues,
            new_values: newValues,
            ip_address: req.ip,
          }).catch(err => {
            logger.error(`[Audit] Failed to save audit log for ${entityName}`, err);
          });
          
          logger.info(`[Audit] User ${userId} performed ${req.method} on ${entityName} ${entityId}`);
        }
        return originalJson.call(this, body);
      };

      next();
    } catch (err) {
      logger.error(`[Audit] Error intercepting request for ${entityName}`, err);
      next();
    }
  };
};
