import { Request, Response } from 'express';
import { ordersService } from './orders.service';

export const ordersController = {
  async create(req: Request, res: Response) {
    try {
      const { budgetId } = req.body;
      const order = await ordersService.createOrderFromBudget(budgetId);
      res.status(201).json(order);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  },

  async list(req: Request, res: Response) {
    try {
      const orders = await ordersService.listOrders();
      res.json(orders);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async kanban(req: Request, res: Response) {
    try {
      const data = await ordersService.getKanbanData();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async updateStatus(req: Request, res: Response) {
    try {
      // Assuming req.user exists from auth middleware, otherwise null
      const userId = (req as any).user?.id;
      const order = await ordersService.updateOrderStatus(req.params.id as string, req.body.status, userId);
      res.json(order);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: error.errors });
      } else {
        res.status(400).json({ error: error.message }); // 400 for business rules like ANTI-008
      }
    }
  },

  async getPurchaseList(req: Request, res: Response) {
    try {
      const list = await ordersService.getPurchaseList(req.params.id as string);
      res.json(list);
    } catch (error: any) {
      res.status(404).json({ error: error.message });
    }
  },

  async generatePurchaseList(req: Request, res: Response) {
    try {
      const list = await ordersService.generatePurchaseListFromBudget(req.params.id as string);
      res.status(201).json(list);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  },

  async addPurchaseItem(req: Request, res: Response) {
    try {
      const item = await ordersService.addPurchaseItem(req.params.id as string, req.body);
      res.status(201).json(item);
    } catch (error: any) {
      res.status(400).json({ error: error.message || error.errors });
    }
  },

  async removePurchaseItem(req: Request, res: Response) {
    try {
      await ordersService.removePurchaseItem(req.params.itemId as string);
      res.status(204).send();
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  },

  async updatePurchaseListStatus(req: Request, res: Response) {
    try {
      const { action } = req.body; // 'sent' | 'purchased'
      const list = await ordersService.updatePurchaseListStatus(req.params.id as string, action);
      res.json(list);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
};
