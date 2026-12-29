jest.mock('../../../config/database', () => {
  const mockDb: any = jest.fn();
  return mockDb;
});

import db from '../../../config/database';
import { ordersService } from '../orders.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

const UUID1 = '550e8400-e29b-41d4-a716-446655440000';
const UUID2 = '550e8400-e29b-41d4-a716-446655440001';

// Creates a callable mock function (like trx or knex) with chained methods and thenable interface
function makeCallableChain(resolveValue: any, extraMethods: any = {}) {
  const p = Promise.resolve(resolveValue);
  const chain: any = jest.fn().mockImplementation(() => chain);
  Object.assign(chain, {
    where: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    whereIn: jest.fn().mockReturnThis(),
    join: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    del: jest.fn().mockResolvedValue(1),
    returning: jest.fn().mockResolvedValue([{ id: 'res-1' }]),
    first: jest.fn().mockResolvedValue(resolveValue),
    raw: jest.fn().mockResolvedValue({ rows: [{ nextval: '1001' }] }),
    then: p.then.bind(p),
    catch: p.catch.bind(p),
    ...extraMethods,
  });
  return chain;
}

describe('OrdersService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('listOrders', () => {
    itNaEmpresa('returns ordered list of work orders', async () => {
      const mockOrders = [{ id: UUID1, status: 'AGUARDANDO_COMPRA' }];
      const chain = makeCallableChain(mockOrders);
      (db as any).mockReturnValue(chain);

      const res = await ordersService.listOrders();
      expect(res).toEqual(mockOrders);
    });
  });

  describe('getKanbanData', () => {
    itNaEmpresa('groups orders by status into kanban structure', async () => {
      const mockOrders = [
        { id: UUID1, status: 'AGUARDANDO_COMPRA' },
        { id: UUID2, status: 'UNKNOWN_STATUS' },
      ];
      const chain = makeCallableChain(mockOrders);
      (db as any).mockReturnValue(chain);

      const kanban = await ordersService.getKanbanData();
      expect(kanban.AGUARDANDO_COMPRA).toHaveLength(1);
      expect(kanban.FINALIZADO).toEqual([]);
    });
  });

  describe('createOrderFromBudget', () => {
    itNaEmpresa('throws when budget not found', async () => {
      const trxChain = makeCallableChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      await expect(ordersService.createOrderFromBudget(UUID1)).rejects.toThrow('Orçamento não encontrado');
    });

    itNaEmpresa('throws when budget status is invalid', async () => {
      const trxChain = makeCallableChain(null, {
        first: jest.fn().mockResolvedValue({ id: UUID1, status: 'EM_ELABORACAO' })
      });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      await expect(ordersService.createOrderFromBudget(UUID1)).rejects.toThrow('Orçamento deve estar aprovado');
    });

    itNaEmpresa('throws when sequence returns NaN', async () => {
      const trxChain = makeCallableChain(null, {
        first: jest.fn().mockResolvedValue({ id: UUID1, status: 'APROVADO_OS_GERADA' }),
        raw: jest.fn().mockResolvedValue({ rows: [{ nextval: 'INVALID_NUMBER' }] })
      });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      await expect(ordersService.createOrderFromBudget(UUID1)).rejects.toThrow("Não foi possível obter o número da OS");
    });

    itNaEmpresa('creates work order and purchase list on success', async () => {
      const orderObj = { id: UUID2, number: 1001, status: 'AGUARDANDO_COMPRA' };
      const trxChain = makeCallableChain(null, {
        first: jest.fn().mockResolvedValue({ id: UUID1, status: 'ENVIADO_AGUARDANDO_APROVACAO' }),
        raw: jest.fn().mockResolvedValue({ rows: [{ nextval: '1001' }] }),
        insert: jest.fn().mockReturnThis(),
        returning: jest.fn().mockResolvedValue([orderObj]),
        update: jest.fn().mockResolvedValue(1)
      });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      const res = await ordersService.createOrderFromBudget(UUID1);
      expect(res).toEqual(orderObj);
    });
  });

  describe('updateOrderStatus', () => {
    itNaEmpresa('throws when order not found', async () => {
      const trxChain = makeCallableChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      await expect(ordersService.updateOrderStatus(UUID1, 'MATERIAIS_COMPRADOS')).rejects.toThrow('OS não encontrada');
    });

    itNaEmpresa('throws ANTI-008 when advancing to PRONTO_PARA_INSTALACAO without completed purchases', async () => {
      const order = { id: UUID1, status: 'AGUARDANDO_COMPRA' };
      const pList = { id: 'pl-1', purchased_at: null };

      let firstCallCount = 0;
      const trxChain = makeCallableChain(null, {
        first: jest.fn().mockImplementation(() => {
          firstCallCount++;
          return firstCallCount === 1 ? Promise.resolve(order) : Promise.resolve(pList);
        })
      });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      await expect(ordersService.updateOrderStatus(UUID1, 'PRONTO_PARA_INSTALACAO')).rejects.toThrow('ANTI-008');
    });

    itNaEmpresa('updates status and inserts audit event when valid', async () => {
      const order = { id: UUID1, status: 'AGUARDANDO_COMPRA' };
      const updatedOrder = { id: UUID1, status: 'MATERIAIS_COMPRADOS' };

      const trxChain = makeCallableChain(null, {
        first: jest.fn().mockResolvedValue(order),
        update: jest.fn().mockReturnThis(),
        returning: jest.fn().mockResolvedValue([updatedOrder]),
        insert: jest.fn().mockResolvedValue([1])
      });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      const res = await ordersService.updateOrderStatus(UUID1, 'MATERIAIS_COMPRADOS', 'user-123');
      expect(res).toEqual(updatedOrder);
    });
  });

  describe('getPurchaseList', () => {
    itNaEmpresa('throws when purchase list not found', async () => {
      const chain = makeCallableChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).mockReturnValue(chain);

      await expect(ordersService.getPurchaseList(UUID1)).rejects.toThrow('Lista de compras não encontrada');
    });

    itNaEmpresa('returns purchase list with items', async () => {
      const pList = { id: 'pl-1', order_id: UUID1 };
      const items = [{ id: 'item-1', name: 'Item 1' }];

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        if (callCount === 1) return makeCallableChain(null, { first: jest.fn().mockResolvedValue(pList) });
        return makeCallableChain(items);
      });

      const res = await ordersService.getPurchaseList(UUID1);
      expect(res).toEqual({ id: 'pl-1', order_id: UUID1, items });
    });
  });

  describe('generatePurchaseListFromBudget', () => {
    itNaEmpresa('throws when order not found', async () => {
      const trxChain = makeCallableChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      await expect(ordersService.generatePurchaseListFromBudget(UUID1)).rejects.toThrow('OS não encontrada');
    });

    itNaEmpresa('generates purchase items for VIDRO and ACESSORIO items', async () => {
      const order = { id: UUID1, budget_id: 'b-1' };
      const pList = { id: 'pl-1', order_id: UUID1 };
      const budgetItems = [
        { id: 'bi-1', item_type: 'VIDRO', product_id: 'g-1', quantity: 10 },
        { id: 'bi-2', item_type: 'ACESSORIO', product_id: 'a-1', description: 'Fechadura', quantity: 2, unit: 'un' },
      ];
      const glassDef = { id: 'g-1', category: 'Temperado', thickness_mm: 8 };

      const trxChain = jest.fn().mockImplementation((table: string) => {
        if (table === 'work_orders') return makeCallableChain(order, { first: jest.fn().mockResolvedValue(order) });
        if (table === 'purchase_lists') return makeCallableChain(pList, { first: jest.fn().mockResolvedValue(pList) });
        if (table === 'budget_items') return makeCallableChain(budgetItems);
        if (table === 'glass_prices') return makeCallableChain(glassDef, { first: jest.fn().mockResolvedValue(glassDef) });
        if (table === 'purchase_items') return makeCallableChain([{ id: 'pi-1' }], { del: jest.fn().mockResolvedValue(1), insert: jest.fn().mockResolvedValue(1) });
        return makeCallableChain([]);
      });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      const res = await ordersService.generatePurchaseListFromBudget(UUID1);
      expect(res).toBeDefined();
    });

    itNaEmpresa('keeps glass colors apart and rounds the 10% loss margin', async () => {
      const order = { id: UUID1, budget_id: 'b-1' };
      const pList = { id: 'pl-1', order_id: UUID1 };
      const budgetItems = [
        { id: 'bi-1', item_type: 'VIDRO', product_id: 'g-fume', quantity: 4 },
        { id: 'bi-2', item_type: 'VIDRO', product_id: 'g-incolor', quantity: 2.28 },
        { id: 'bi-3', item_type: 'VIDRO', product_id: 'g-incolor', quantity: 1.5 },
      ];
      const glasses: Record<string, any> = {
        'g-fume': { id: 'g-fume', name: 'Temperado Fumê 8mm', category: 'Temperado', thickness_mm: 8 },
        'g-incolor': { id: 'g-incolor', name: 'Temperado Incolor 8mm', category: 'Temperado', thickness_mm: 8 },
      };
      const insert = jest.fn().mockResolvedValue(1);

      const trxChain = jest.fn().mockImplementation((table: string) => {
        if (table === 'work_orders') return makeCallableChain(order, { first: jest.fn().mockResolvedValue(order) });
        if (table === 'purchase_lists') return makeCallableChain(pList, { first: jest.fn().mockResolvedValue(pList) });
        if (table === 'budget_items') return makeCallableChain(budgetItems);
        if (table === 'glass_prices') {
          let id = '';
          return makeCallableChain(null, {
            where: jest.fn().mockImplementation(function (this: any, _col: string, value: string) { id = value; return this; }),
            first: jest.fn().mockImplementation(async () => glasses[id]),
          });
        }
        if (table === 'purchase_items') return makeCallableChain([], { del: jest.fn().mockResolvedValue(1), insert });
        return makeCallableChain([]);
      });
      (db as any).transaction = jest.fn().mockImplementation(async (cb) => cb(trxChain));

      await ordersService.generatePurchaseListFromBudget(UUID1);

      const rows = insert.mock.calls[0][0];
      expect(rows).toHaveLength(2);
      const fume = rows.find((r: any) => r.product_name.includes('Fumê'));
      const incolor = rows.find((r: any) => r.product_name.includes('Incolor'));
      expect(fume.quantity).toBe(4.4);
      expect(incolor.quantity).toBe(4.16); // (2,28 + 1,5) x 1,10 = 4,158
    });
  });

  describe('addPurchaseItem', () => {
    const validItemData = {
      product_type: 'ACESSORIO',
      product_name: 'Silicone Preto',
      quantity: 2,
      unit: 'UN',
      unit_cost: 15
    };

    itNaEmpresa('throws when purchase list not found', async () => {
      const chain = makeCallableChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).mockReturnValue(chain);

      await expect(ordersService.addPurchaseItem(UUID1, validItemData)).rejects.toThrow('Lista não encontrada');
    });

    itNaEmpresa('adds valid purchase item', async () => {
      const pList = { id: 'pl-1' };
      const newItem = { id: 'pi-1', ...validItemData };

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        if (callCount === 1) return makeCallableChain(null, { first: jest.fn().mockResolvedValue(pList) });
        return makeCallableChain(null, { insert: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([newItem]) });
      });

      const res = await ordersService.addPurchaseItem(UUID1, validItemData);
      expect(res).toEqual(newItem);
    });
  });

  describe('removePurchaseItem', () => {
    itNaEmpresa('deletes item by ID', async () => {
      const chain = makeCallableChain(null, { del: jest.fn().mockResolvedValue(1) });
      (db as any).mockReturnValue(chain);

      await expect(ordersService.removePurchaseItem('pi-1')).resolves.toBeUndefined();
    });
  });

  describe('updatePurchaseListStatus', () => {
    itNaEmpresa('throws when list not found', async () => {
      const chain = makeCallableChain(null, { first: jest.fn().mockResolvedValue(null) });
      (db as any).mockReturnValue(chain);

      await expect(ordersService.updatePurchaseListStatus(UUID1, 'sent')).rejects.toThrow('Lista não encontrada');
    });

    itNaEmpresa('updates sent_at timestamp when action is sent', async () => {
      const pList = { id: 'pl-1' };
      const updatedList = { id: 'pl-1', sent_at: new Date() };

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        if (callCount === 1) return makeCallableChain(null, { first: jest.fn().mockResolvedValue(pList) });
        return makeCallableChain(null, { update: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([updatedList]) });
      });

      const res = await ordersService.updatePurchaseListStatus(UUID1, 'sent');
      expect(res).toEqual(updatedList);
    });

    itNaEmpresa('updates purchased_at timestamp when action is purchased', async () => {
      const pList = { id: 'pl-1' };
      const updatedList = { id: 'pl-1', purchased_at: new Date() };

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        if (callCount === 1) return makeCallableChain(null, { first: jest.fn().mockResolvedValue(pList) });
        return makeCallableChain(null, { update: jest.fn().mockReturnThis(), returning: jest.fn().mockResolvedValue([updatedList]) });
      });

      const res = await ordersService.updatePurchaseListStatus(UUID1, 'purchased');
      expect(res).toEqual(updatedList);
    });
  });
});
