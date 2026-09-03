import { Request, Response } from 'express';
import { dashboardService } from './dashboard.service';
import { pricingService } from './pricing.service';
import { generatePricingExcel } from './pricingExcelGenerator';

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
      const period = (req.query.period as string) || '30d';
      const chartData = await dashboardService.getRevenueChart(period);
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
  },

  async getPricingInsights(req: Request, res: Response) {
    try {
      const period = (req.query.period as string) || 'all';
      const insights = await pricingService.getPricingInsights(period);
      res.json(insights);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getPricingExcel(req: Request, res: Response) {
    try {
      const period = (req.query.period as string) || 'all';
      const periodLabelMap: Record<string, string> = {
        all: 'TODOS OS PERÍODOS',
        '7d': 'ÚLTIMOS 7 DIAS',
        '30d': 'ÚLTIMOS 30 DIAS',
        '90d': 'ÚLTIMOS 90 DIAS',
        '12m': 'ÚLTIMOS 12 MESES'
      };

      const insights = await pricingService.getPricingInsights(period);
      const excelBuffer = await generatePricingExcel(
        insights.items || [],
        insights.summary || {},
        periodLabelMap[period] || 'TODOS OS PERÍODOS'
      );

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=precos_praticados_${new Date().toISOString().slice(0, 10)}.xlsx`);
      res.setHeader('Content-Length', excelBuffer.length);
      res.send(excelBuffer);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getFrequentBudgets(req: Request, res: Response) {
    try {
      const frequent = await dashboardService.getFrequentBudgets();
      res.json(frequent);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
};
