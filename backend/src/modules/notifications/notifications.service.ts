import db from '../../config/database';
import { scoped } from '../../shared/companyScope';
import { currentCompanyId } from '../../shared/companyContext';
import { pushService } from './push.service';

export interface CreateNotificationDTO {
  /** Fora de uma requisição (tarefa agendada), quem chama informa a empresa. */
  company_id?: string;
  user_id?: string | null;
  title: string;
  message: string;
  type?: 'INFO' | 'WARNING' | 'ACTION';
  link?: string | null;
}

export const notificationsService = {
  async listNotifications(userId?: string, unreadOnly: boolean = false, limit: number = 20) {
    let query = scoped('notifications').orderBy('created_at', 'desc').limit(limit);

    if (userId) {
      query = query.where((builder) => {
        builder.where('user_id', userId).orWhereNull('user_id');
      });
    }

    if (unreadOnly) {
      query = query.where('read', false);
    }

    const notifications = await query;
    
    // Count total unread
    let unreadQuery = scoped('notifications').where('read', false);
    if (userId) {
      unreadQuery = unreadQuery.where((builder) => {
        builder.where('user_id', userId).orWhereNull('user_id');
      });
    }
    const [{ count }] = await unreadQuery.count('* as count');

    return {
      notifications,
      unread_count: Number(count || 0)
    };
  },

  async createNotification(data: CreateNotificationDTO) {
    const companyId = data.company_id ?? currentCompanyId();
    const [notification] = await db('notifications')
      .insert({
        company_id: companyId,
        user_id: data.user_id || null,
        title: data.title,
        message: data.message,
        type: data.type || 'INFO',
        link: data.link || null,
        read: false
      })
      .returning('*');

    // Trigger Web Push notification asynchronously to registered devices (notebooks & mobile phones)
    pushService.sendPushToCompany(companyId, {
      title: data.title,
      message: data.message,
      link: data.link || '/finance',
    }).catch(() => {});

    return notification;
  },

  async markAsRead(id: string) {
    const [updated] = await scoped('notifications')
      .where('id', id)
      .update({ read: true })
      .returning('*');
    if (!updated) throw new Error('Notificação não encontrada');
    return updated;
  },

  async markAllAsRead(userId?: string) {
    let query = scoped('notifications').where('read', false);
    if (userId) {
      query = query.where((builder) => {
        builder.where('user_id', userId).orWhereNull('user_id');
      });
    }
    await query.update({ read: true });
    return { success: true };
  }
};
