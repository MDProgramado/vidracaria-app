import { Request, Response } from 'express';
import { gdprService } from './gdpr.service';

export class GdprController {
  async requestDeletion(req: Request, res: Response) {
    try {
      const { clientId } = req.body;
      if (!clientId) {
        return res.status(400).json({ error: 'client_id é obrigatório.' });
      }

      const request = await gdprService.requestDeletion(clientId);
      return res.status(201).json(request);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getRequests(req: Request, res: Response) {
    try {
      const requests = await gdprService.getRequests();
      return res.status(200).json(requests);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async processDeletion(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const adminId = (req as any).user?.userId;

      if (!adminId) {
        return res.status(401).json({ error: 'Não autorizado.' });
      }

      const result = await gdprService.processDeletion(id as string, adminId);
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async rejectDeletion(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const adminId = (req as any).user?.userId;

      if (!adminId) {
        return res.status(401).json({ error: 'Não autorizado.' });
      }

      const result = await gdprService.rejectDeletion(id as string, adminId, reason);
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}

export const gdprController = new GdprController();
