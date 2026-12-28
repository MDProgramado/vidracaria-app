jest.mock('../../../config/database');
jest.mock('../../finance/finance.service', () => ({
  financeService: {
    getSummary: jest.fn(),
    getReceivables: jest.fn(),
  }
}));

import db from '../../../config/database';
import { financeService } from '../../finance/finance.service';
import { dashboardService } from '../dashboard.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

const mockDb = db as jest.MockedFunction<any>;

function makeChain(resolveWith: any) {
  const p = Promise.resolve(resolveWith);
  const chain: any = {
    where: jest.fn().mockReturnThis(),
    whereNull: jest.fn().mockReturnThis(),
    whereIn: jest.fn().mockReturnThis(),
    whereBetween: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    count: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    join: jest.fn().mockReturnThis(),
    first: jest.fn().mockResolvedValue(resolveWith),
    then: p.then.bind(p),
    catch: p.catch.bind(p),
  };
  return chain;
}

describe('DashboardService Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getSummary', () => {
    itNaEmpresa('returns parsed summary metrics', async () => {
      const mockResult = { total_os: '5', faturamento: '15000', lucro: '6000', ticket_medio: '3000' };
      const chain = makeChain(mockResult);
      mockDb.mockReturnValue(chain);

      const result = await dashboardService.getSummary(
        new Date('2026-01-01'),
        new Date('2026-12-31')
      );

      expect(result.totalOS).toBe(5);
      expect(result.revenue).toBe(15000);
      expect(result.profit).toBe(6000);
      expect(result.averageTicket).toBe(3000);
    });

    itNaEmpresa('returns zeros when result is null/empty', async () => {
      const chain = makeChain(null);
      mockDb.mockReturnValue(chain);

      const result = await dashboardService.getSummary(
        new Date('2026-01-01'),
        new Date('2026-12-31')
      );

      expect(result.totalOS).toBe(0);
      expect(result.revenue).toBe(0);
      expect(result.profit).toBe(0);
      expect(result.averageTicket).toBe(0);
    });
  });

  describe('getRevenueChart', () => {
    itNaEmpresa('returns monthly revenue array', async () => {
      const now = new Date();
      const mockBudgets = [
        { created_at: now.toISOString(), total: 5000 }
      ];
      const chain = makeChain(mockBudgets);
      mockDb.mockReturnValue(chain);

      const result = await dashboardService.getRevenueChart('90d');

      expect(result).toHaveLength(3);
      expect(result[2].value).toBe(5000);
    });

    itNaEmpresa('handles empty budgets gracefully', async () => {
      const chain = makeChain([]);
      mockDb.mockReturnValue(chain);

      const result = await dashboardService.getRevenueChart('12m');

      expect(result).toHaveLength(12);
      expect(result[0].value).toBe(0);
    });
  });

  describe('getTopProducts', () => {
    itNaEmpresa('returns mapped product list with count', async () => {
      const mockProducts = [
        { name: 'Box de Correr', count: '10' },
        { name: null, count: '5' },
      ];
      const chain = makeChain(mockProducts);
      mockDb.mockReturnValue(chain);

      const result = await dashboardService.getTopProducts(
        new Date('2026-01-01'), new Date('2026-12-31'), 5
      );

      expect(result[0].name).toBe('Box de Correr');
      expect(result[0].value).toBe(10);
      expect(result[1].name).toBe('Desconhecido'); // null → fallback
      expect(result[1].value).toBe(5);
    });
  });

  describe('getPendingPayments', () => {
    itNaEmpresa('returns payment summary with empty overdue list', async () => {
      (financeService.getSummary as jest.Mock).mockResolvedValue({
        total_open: 5000,
        total_upcoming: 2000,
        total_overdue: 1500
      });
      (financeService.getReceivables as jest.Mock).mockResolvedValue([
        { id: 'r1', payment_status: 'A_VENCER', order_number: 100, client_name: 'João', balance: 1000, scheduled_for: '2026-09-01' }
      ]);

      const result = await dashboardService.getPendingPayments();

      expect(result.totalPending).toBe(5000);
      expect(result.dueSoon).toBe(2000);
      expect(result.overdueTotal).toBe(1500);
      expect(result.overdueList).toHaveLength(0); // No VENCIDO items
    });

    itNaEmpresa('returns overdue list with VENCIDO items (covers filter/map branches at lines 103-110)', async () => {
      (financeService.getSummary as jest.Mock).mockResolvedValue({
        total_open: 8000,
        total_upcoming: 1000,
        total_overdue: 3000
      });
      (financeService.getReceivables as jest.Mock).mockResolvedValue([
        { id: 'r1', payment_status: 'VENCIDO', order_number: 101, client_name: 'Ana', balance: 2000, scheduled_for: '2026-07-01' },
        { id: 'r2', payment_status: 'VENCIDO', order_number: 102, client_name: 'Carlos', balance: 1000, scheduled_for: '2026-07-15' },
        { id: 'r3', payment_status: 'A_VENCER', order_number: 103, client_name: 'Maria', balance: 500, scheduled_for: '2026-09-01' },
      ]);

      const result = await dashboardService.getPendingPayments();

      expect(result.overdueList).toHaveLength(2);
      expect(result.overdueList[0].description).toContain('OS #101');
      expect(result.overdueList[0].amount).toBe(2000);
    });

    itNaEmpresa('limits overdueList to 5 items', async () => {
      (financeService.getSummary as jest.Mock).mockResolvedValue({
        total_open: 50000, total_upcoming: 0, total_overdue: 50000
      });
      
      // 7 overdue items → should return only 5
      const overdueItems = Array.from({ length: 7 }, (_, i) => ({
        id: `r${i}`,
        payment_status: 'VENCIDO',
        order_number: 100 + i,
        client_name: `Client ${i}`,
        balance: 1000,
        scheduled_for: '2026-07-01'
      }));
      (financeService.getReceivables as jest.Mock).mockResolvedValue(overdueItems);

      const result = await dashboardService.getPendingPayments();

      expect(result.overdueList).toHaveLength(5);
    });
  });
});
