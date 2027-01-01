import db from '../../config/database';
import { logger } from '../../shared/logger';
import { asyncContext } from '../../shared/asyncContext';
import { scoped, withCompany } from '../../shared/companyScope';
import { marcaDeSuporte } from '../../middleware/suporte';

export class AuditService {
  /**
   * Registra uma alteração de forma assíncrona para não bloquear o event loop.
   */
  public static logChange(
    action: string,
    entity: string,
    entityId: string,
    oldValues: any = null,
    newValues: any = null,
    userId?: string
  ): void {
    const context = asyncContext.getStore();
    const resolvedUserId = userId || context?.userId || null;

    // Fire and forget. A empresa vem do contexto da requisição; se faltar,
    // o erro só vai para o log.
    let linha;
    try {
      linha = withCompany({
        user_id: resolvedUserId,
        action,
        entity,
        entity_id: entityId,
        old_values: oldValues ? JSON.stringify(oldValues) : null,
        new_values: newValues ? JSON.stringify(newValues) : null,
        ...marcaDeSuporte(),
      });
    } catch (err: any) {
      logger.error(`Failed to save audit log for ${action} on ${entity}: ${err.message}`, { action, entity, entityId, error: err.message });
      return;
    }
    db('audit_logs')
      .insert(linha)
      .then(() => {
        logger.debug(`Audit log saved: ${action} on ${entity} ${entityId}`);
      })
      .catch((err) => {
        logger.error(`Failed to save audit log for ${action} on ${entity}: ${err.message}`, {
          action,
          entity,
          entityId,
          error: err.message,
        });
      });
  }

  public static async getLogs(filters: { user_id?: string; action?: string; entity?: string; date_from?: string; date_to?: string }) {
    const query = scoped('audit_logs').select('*').orderBy('created_at', 'desc');

    if (filters.user_id) query.where('user_id', filters.user_id);
    if (filters.action) query.where('action', filters.action);
    if (filters.entity) query.where('entity', filters.entity);
    if (filters.date_from) query.where('created_at', '>=', filters.date_from);
    if (filters.date_to) query.where('created_at', '<=', filters.date_to);

    return await query;
  }
}
