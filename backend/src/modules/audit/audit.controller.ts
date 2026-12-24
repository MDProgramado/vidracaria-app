import { Request, Response, NextFunction } from 'express';
import { AuditService } from './audit.service';

export class AuditController {
  public async getLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = {
        user_id: req.query.user_id as string,
        action: req.query.action as string,
        entity: req.query.entity as string,
        date_from: req.query.date_from as string,
        date_to: req.query.date_to as string,
      };

      const logs = await AuditService.getLogs(filters);
      res.json(logs);
    } catch (error) {
      next(error);
    }
  }
}

export const auditController = new AuditController();
