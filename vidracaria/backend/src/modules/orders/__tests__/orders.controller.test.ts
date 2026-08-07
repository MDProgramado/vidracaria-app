import { ordersController } from '../orders.controller';
import { ordersService } from '../orders.service';

jest.mock('../orders.service');

describe('OrdersController Unit Tests', () => {
  let req: any;
  let res: any;

  beforeEach(() => {
    req = { params: {}, body: {}, query: {}, user: { id: 'user-1' } };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), send: jest.fn().mockReturnThis() };
    jest.clearAllMocks();
  });

  it('creates order from budget', async () => {
    (ordersService.createOrderFromBudget as jest.Mock).mockResolvedValue({ id: 'o-1' });
    req.body = { budgetId: 'b-1' };

    await ordersController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ id: 'o-1' });
  });

  it('handles error in create order', async () => {
    (ordersService.createOrderFromBudget as jest.Mock).mockRejectedValue(new Error('Orçamento não aprovado'));
    req.body = { budgetId: 'b-1' };

    await ordersController.create(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('lists orders', async () => {
    (ordersService.listOrders as jest.Mock).mockResolvedValue([{ id: 'o-1' }]);

    await ordersController.list(req, res);

    expect(res.json).toHaveBeenCalledWith([{ id: 'o-1' }]);
  });

  it('gets kanban data', async () => {
    (ordersService.getKanbanData as jest.Mock).mockResolvedValue({ RASCUNHO: [] });

    await ordersController.kanban(req, res);

    expect(res.json).toHaveBeenCalledWith({ RASCUNHO: [] });
  });

  it('updates order status with user id', async () => {
    (ordersService.updateOrderStatus as jest.Mock).mockResolvedValue({ id: 'o-1', status: 'EM_CORTE_MONTAGEM' });
    req.params = { id: 'o-1' };
    req.body = { status: 'EM_CORTE_MONTAGEM' };

    await ordersController.updateStatus(req, res);

    expect(res.json).toHaveBeenCalledWith({ id: 'o-1', status: 'EM_CORTE_MONTAGEM' });
  });

  it('handles ZodError in updateStatus', async () => {
    const zodError = new Error('Zod validation error');
    (zodError as any).name = 'ZodError';
    (zodError as any).errors = [{ message: 'Invalid status' }];
    (ordersService.updateOrderStatus as jest.Mock).mockRejectedValue(zodError);

    req.params = { id: 'o-1' };
    await ordersController.updateStatus(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('purchase list endpoints (get, generate, add item, remove item, update status)', async () => {
    (ordersService.getPurchaseList as jest.Mock).mockResolvedValue({ id: 'pl-1' });
    (ordersService.generatePurchaseListFromBudget as jest.Mock).mockResolvedValue({ id: 'pl-1' });
    (ordersService.addPurchaseItem as jest.Mock).mockResolvedValue({ id: 'pli-1' });
    (ordersService.removePurchaseItem as jest.Mock).mockResolvedValue(true);
    (ordersService.updatePurchaseListStatus as jest.Mock).mockResolvedValue({ id: 'pl-1', status: 'PURCHASED' });

    req.params = { id: 'o-1', itemId: 'item-1' };
    req.body = { action: 'purchased' };

    await ordersController.getPurchaseList(req, res);
    expect(res.json).toHaveBeenCalledWith({ id: 'pl-1' });

    await ordersController.generatePurchaseList(req, res);
    expect(res.status).toHaveBeenCalledWith(201);

    await ordersController.addPurchaseItem(req, res);
    expect(res.status).toHaveBeenCalledWith(201);

    await ordersController.removePurchaseItem(req, res);
    expect(res.status).toHaveBeenCalledWith(204);

    await ordersController.updatePurchaseListStatus(req, res);
    expect(res.json).toHaveBeenCalledWith({ id: 'pl-1', status: 'PURCHASED' });
  });
});
