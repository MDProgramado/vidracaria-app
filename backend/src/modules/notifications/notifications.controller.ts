import { Request, Response } from 'express';
import { notificationsService } from './notifications.service';
import { pushService } from './push.service';

export const notificationsController = {
  async list(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.userId as string | undefined;
      const unreadOnly = req.query.unread_only === 'true';
      const rawLimit = req.query.limit ? parseInt(String(req.query.limit), 10) : 20;
      const limit = isNaN(rawLimit) || rawLimit <= 0 ? 20 : rawLimit;

      const data = await notificationsService.listNotifications(userId, unreadOnly, limit);
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  async markAsRead(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      const updated = await notificationsService.markAsRead(id);
      return res.json(updated);
    } catch (err: any) {
      const status = err.message === 'Notificação não encontrada' ? 404 : 500;
      return res.status(status).json({ error: err.message });
    }
  },

  async markAllAsRead(req: Request, res: Response) {
    try {
      const userId = (req as any).user?.userId as string | undefined;
      await notificationsService.markAllAsRead(userId);
      return res.json({ success: true, message: 'Todas as notificações foram marcadas como lidas.' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  async getVapidKey(req: Request, res: Response) {
    try {
      const publicKey = pushService.getPublicKey();
      return res.json({ publicKey });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  },

  async subscribe(req: Request, res: Response) {
    // O suporte da plataforma não recebe notificações da vidraçaria (seção 7.7).
    if ((req as any).user?.supportBy) {
      return res.status(403).json({ error: 'O suporte não recebe notificações.' });
    }
    try {
      const userId = (req as any).user?.userId as string | null ?? null;
      const subscription = req.body;
      const userAgent = req.headers['user-agent'];

      const result = await pushService.subscribeDevice(userId, subscription, userAgent);
      return res.status(201).json({ success: true, result });
    } catch (err: any) {
      return res.status(400).json({ error: err.message });
    }
  },

  async unsubscribe(req: Request, res: Response) {
    try {
      const { endpoint } = req.body;
      if (!endpoint) return res.status(400).json({ error: 'endpoint obrigatório' });
      await pushService.unsubscribeDevice(endpoint);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  }
};
