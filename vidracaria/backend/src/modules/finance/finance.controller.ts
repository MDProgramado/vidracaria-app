import { Request, Response } from 'express';
import { financeService } from './finance.service';

export const financeController = {
  async getReceivables(req: Request, res: Response) {
    try {
      const filters = {
        status: req.query.status as string,
        start: req.query.start as string,
        end: req.query.end as string,
        search: req.query.search as string
      };
      const data = await financeService.getReceivables(filters);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getSummary(req: Request, res: Response) {
    try {
      const summary = await financeService.getSummary();
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async registerPayment(req: Request, res: Response) {
    try {
      const result = await financeService.registerPayment(req.body);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: error.errors });
      } else {
        res.status(400).json({ error: error.message });
      }
    }
  },

  async sendBill(req: Request, res: Response) {
    try {
      const result = await financeService.sendBill(req.params.orderId as string);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
};
