import { Request, Response } from 'express';
import { ordersService } from './orders.service';
import { scoped } from '../../shared/companyScope';

/** "Não encontrado" vira 404; o resto usa o status padrão da rota. */
function statusDoErro(error: any, padrao: number): number {
  return /^(OS|Orçamento|Lista( de compras)?|Item da lista) não encontrad/.test(error?.message || '') ? 404 : padrao;
}

export const ordersController = {
  async create(req: Request, res: Response) {
    try {
      const { budgetId } = req.body;
      const order = await ordersService.createOrderFromBudget(budgetId);
      res.status(201).json(order);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message });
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

  async getOne(req: Request, res: Response) {
    try {
      const order = await scoped('work_orders')
        .join('budgets', 'work_orders.budget_id', 'budgets.id')
        .join('clients', 'budgets.client_id', 'clients.id')
        .where('work_orders.id', req.params.id)
        .select('work_orders.*', 'clients.name as client_name', 'budgets.total')
        .first();
      if (!order) return res.status(404).json({ error: 'OS não encontrada' });
      res.json(order);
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
        res.status(statusDoErro(error, 400)).json({ error: error.message }); // 400 for business rules like ANTI-008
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
      res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  },

  async addPurchaseItem(req: Request, res: Response) {
    try {
      const item = await ordersService.addPurchaseItem(req.params.id as string, req.body);
      res.status(201).json(item);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message || error.errors });
    }
  },

  async removePurchaseItem(req: Request, res: Response) {
    try {
      await ordersService.removePurchaseItem(req.params.itemId as string);
      res.status(204).send();
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  },

  async updatePurchaseListStatus(req: Request, res: Response) {
    try {
      const { action } = req.body; // 'sent' | 'purchased'
      const list = await ordersService.updatePurchaseListStatus(req.params.id as string, action);
      res.json(list);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  },

  async updateDueDate(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { due_date } = req.body;

      if (!due_date) {
        return res.status(400).json({ error: 'due_date é obrigatório.' });
      }

      const parsed = new Date(due_date);
      if (isNaN(parsed.getTime())) {
        return res.status(400).json({ error: 'due_date inválido. Use o formato YYYY-MM-DD.' });
      }

      const order = await ordersService.updateOrderDueDate(String(id), String(due_date));
      res.json(order);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  }
};
