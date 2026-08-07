import { Request, Response } from 'express';
import { dashboardService } from './dashboard.service';

function parsePeriod(period: string): { startDate: Date; endDate: Date } {
  const endDate = new Date();
  const startDate = new Date();
  
  if (period === '7d') {
    startDate.setDate(startDate.getDate() - 7);
  } else if (period === '90d') {
    startDate.setDate(startDate.getDate() - 90);
  } else if (period === '12m') {
    startDate.setFullYear(startDate.getFullYear() - 1);
  } else {
    // Default 30d
    startDate.setDate(startDate.getDate() - 30);
  }

  return { startDate, endDate };
}

export const dashboardController = {
  async getSummary(req: Request, res: Response) {
    try {
      const period = (req.query.period as string) || '30d';
      const { startDate, endDate } = parsePeriod(period);
      const summary = await dashboardService.getSummary(startDate, endDate);
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getRevenueChart(req: Request, res: Response) {
    try {
      const chartData = await dashboardService.getRevenueChart(12);
      res.json(chartData);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getTopProducts(req: Request, res: Response) {
    try {
      const period = (req.query.period as string) || '30d';
      const { startDate, endDate } = parsePeriod(period);
      const products = await dashboardService.getTopProducts(startDate, endDate, 5);
      res.json(products);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getPendingPayments(req: Request, res: Response) {
    try {
      const paymentsInfo = await dashboardService.getPendingPayments();
      res.json(paymentsInfo);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
};
