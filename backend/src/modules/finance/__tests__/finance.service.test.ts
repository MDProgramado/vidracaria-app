import { financeService } from '../finance.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

// Mock DB
jest.mock('../../../config/database', () => {
  const mockDb: any = jest.fn();
  mockDb.transaction = jest.fn();
  return mockDb;
});

import db from '../../../config/database';

// Helper: creates a thenable knex-like chain that resolves to resolveValue
function mockDbChain(resolveValue: any[]) {
  const p = Promise.resolve(resolveValue);
  const chain: any = {
    join: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    sum: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    // Thenable: allows `await chain` to resolve properly
    then: p.then.bind(p),
    catch: p.catch.bind(p),
  };
  (db as any).mockReturnValue(chain);
  return chain;
}

// Helper to build a receivable row
function buildRow(overrides: any = {}) {
  return {
    id: 'o-1',
    order_number: 1,
    status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
    scheduled_for: null,
    total: '1000.00',
    client_name: 'Alice',
    client_phone: '11999999999',
    total_paid: '0',
    ...overrides,
  };
}

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('FinanceService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getReceivables - paymentStatus branches', () => {
    itNaEmpresa('returns payment_status=PAGO when balance <= 0', async () => {
      mockDbChain([buildRow({ total: '100.00', total_paid: '100.00' })]);

      const result = await financeService.getReceivables({});

      expect(result[0].payment_status).toBe('PAGO');
      expect(result[0].balance).toBe(0);
    });

    itNaEmpresa('returns payment_status=VENCIDO when past due and balance > 0', async () => {
      const pastDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
      mockDbChain([buildRow({ total: '1000.00', total_paid: '0', scheduled_for: pastDate })]);

      const result = await financeService.getReceivables({});

      expect(result[0].payment_status).toBe('VENCIDO');
    });

    itNaEmpresa('returns payment_status=AGUARDANDO_COBRANCA when status is CONCLUIDO_AGUARDANDO_PAGAMENTO', async () => {
      const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
      mockDbChain([buildRow({
        total: '1000.00', total_paid: '0',
        scheduled_for: futureDate,
        status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO'
      })]);

      const result = await financeService.getReceivables({});

      expect(result[0].payment_status).toBe('AGUARDANDO_COBRANCA');
    });

    itNaEmpresa('returns payment_status=A_VENCER when future scheduled and not CONCLUIDO', async () => {
      const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
      mockDbChain([buildRow({
        total: '1000.00', total_paid: '0',
        scheduled_for: futureDate,
        status: 'EM_INSTALACAO'
      })]);

      const result = await financeService.getReceivables({});

      expect(result[0].payment_status).toBe('A_VENCER');
    });

    itNaEmpresa('applies status filter when provided', async () => {
      const chain = mockDbChain([]);

      await financeService.getReceivables({ status: 'FINALIZADO' });

      expect(chain.where).toHaveBeenCalledWith('work_orders.status', 'FINALIZADO');
    });

    itNaEmpresa('applies start, end, and search filters when provided', async () => {
      const chain = mockDbChain([]);

      await financeService.getReceivables({ start: '2026-01-01', end: '2026-12-31', search: 'Alice' });

      expect(chain.where).toHaveBeenCalledWith('work_orders.scheduled_for', '>=', '2026-01-01');
      expect(chain.where).toHaveBeenCalledWith('work_orders.scheduled_for', '<=', '2026-12-31');
      expect(chain.where).toHaveBeenCalledWith('clients.name', 'ilike', '%Alice%');
    });

    itNaEmpresa('handles null total and total_paid gracefully (defaults to 0)', async () => {
      mockDbChain([buildRow({ total: null, total_paid: null })]);

      const result = await financeService.getReceivables({});

      expect(result[0].total).toBe(0);
      expect(result[0].total_paid).toBe(0);
      expect(result[0].balance).toBe(0);
    });
  });

  describe('getSummary - branch coverage', () => {
    itNaEmpresa('sums open, overdue, and upcoming correctly', async () => {
      const pastDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
      const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

      mockDbChain([
        // overdue: has balance > 0 and scheduled_for in the past
        buildRow({ total: '500.00', total_paid: '0', scheduled_for: pastDate, status: 'EM_INSTALACAO' }),
        // upcoming: has balance > 0, scheduled_for in next 30 days
        buildRow({ total: '300.00', total_paid: '0', scheduled_for: futureDate, status: 'EM_INSTALACAO' }),
        // paid: balance = 0, FINALIZADO status (should not count)
        buildRow({ total: '200.00', total_paid: '200.00', scheduled_for: null, status: 'FINALIZADO' }),
      ]);

      const summary = await financeService.getSummary();

      expect(summary.total_open).toBeGreaterThan(0);
      expect(summary.total_overdue).toBeGreaterThan(0);
      expect(summary.total_upcoming).toBeGreaterThan(0);
    });

    itNaEmpresa('returns all zeros when no open receivables', async () => {
      mockDbChain([
        buildRow({ total: '100.00', total_paid: '100.00', status: 'FINALIZADO' }),
      ]);

      const summary = await financeService.getSummary();

      expect(summary.total_open).toBe(0);
      expect(summary.total_overdue).toBe(0);
      expect(summary.total_upcoming).toBe(0);
    });

    itNaEmpresa('returns all zeros when receivables list is empty', async () => {
      mockDbChain([]);

      const summary = await financeService.getSummary();

      expect(summary.total_open).toBe(0);
      expect(summary.total_overdue).toBe(0);
    });

    itNaEmpresa('does not add to upcoming when scheduled_for is beyond 30 days', async () => {
      const farFuture = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString(); // 60 days
      mockDbChain([
        buildRow({ total: '500.00', total_paid: '0', scheduled_for: farFuture, status: 'EM_INSTALACAO' }),
      ]);

      const summary = await financeService.getSummary();

      expect(summary.total_open).toBeGreaterThan(0);
      expect(summary.total_upcoming).toBe(0); // outside the 30-day window
    });
  });

  describe('registerPayment', () => {
    const validPaymentData = {
      order_id: VALID_UUID,
      amount: 50,
      payment_type: 'SALDO' as const,
      method: 'PIX' as const,
    };

    itNaEmpresa('throws ZodError when required fields are missing', async () => {
      await expect(financeService.registerPayment({ amount: 100 })).rejects.toThrow();
    });

    itNaEmpresa('throws when order not found', async () => {
      // Chain for the join query - returns null for first()
      const orderChain: any = {
        join: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue(null),
      };
      (db as any).mockReturnValue(orderChain);

      await expect(financeService.registerPayment(validPaymentData)).rejects.toThrow('Ordem de Serviço não encontrada');
    });

    itNaEmpresa('throws when payment amount exceeds remaining balance', async () => {
      const orderChain: any = {
        join: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({ id: 'o-1', status: 'EM_INSTALACAO', total: '100.00' }),
      };
      const paymentsChain: any = {
        where: jest.fn().mockReturnThis(),
        whereNull: jest.fn().mockReturnThis(),
        sum: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({ total_paid: '50' }),
      };

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        return callCount === 1 ? orderChain : paymentsChain;
      });

      await expect(financeService.registerPayment({
        ...validPaymentData,
        amount: 200, // exceeds balance of 50 (100 - 50 = 50)
      })).rejects.toThrow('não pode ser superior ao saldo devedor');
    });
  });

  describe('sendBill', () => {
    itNaEmpresa('throws when order not found', async () => {
      const chain: any = {
        join: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue(null),
      };
      (db as any).mockReturnValue(chain);

      await expect(financeService.sendBill(VALID_UUID)).rejects.toThrow('Ordem de serviço não encontrada');
    });

    itNaEmpresa('throws when order is already fully paid', async () => {
      const orderChain: any = {
        join: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({
          id: 'o-1', order_number: 1, status: 'FINALIZADO',
          total: '100.00', client_name: 'Alice', client_phone: '11999999999'
        }),
      };
      const paymentsChain: any = {
        where: jest.fn().mockReturnThis(),
        whereNull: jest.fn().mockReturnThis(),
        sum: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({ total_paid: '100' }),
      };

      let callCount = 0;
      (db as any).mockImplementation(() => {
        callCount++;
        return callCount === 1 ? orderChain : paymentsChain;
      });

      await expect(financeService.sendBill(VALID_UUID)).rejects.toThrow('já está totalmente paga');
    });

    itNaEmpresa('generates WhatsApp bill URL with photo text when install photo exists', async () => {
      const orderChain: any = {
        join: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({
          id: 'o-1', order_number: 101, status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
          total: '500.00', client_name: 'Carlos Silva', client_phone: '(11) 98888-7777'
        }),
      };
      const paymentsChain: any = {
        where: jest.fn().mockReturnThis(),
        whereNull: jest.fn().mockReturnThis(),
        sum: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({ total_paid: '200' }),
      };
      const photoChain: any = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue({ id: 'p-1', photo_url: 'https://example.com/photo.jpg' })
      };
      const eventChain: any = {
        insert: jest.fn().mockResolvedValue([1])
      };

      // Dados da empresa (lidos com filtro de empresa desde a etapa 2c1): sem cadastro.
      const settingsChain: any = {
        where: jest.fn().mockReturnThis(),
        first: jest.fn().mockResolvedValue(null),
      };

      let callCount = 0;
      (db as any).mockImplementation((tabela: string) => {
        if (tabela === 'company_settings') return settingsChain;
        callCount++;
        if (callCount === 1) return orderChain;
        if (callCount === 2) return paymentsChain;
        if (callCount === 3) return photoChain;
        return eventChain;
      });

      const res = await financeService.sendBill('o-1');
      expect(res.url).toContain('https://wa.me/5511988887777');
      expect(res.url).toContain('Confira%20a%20foto');
    });
  });
});
