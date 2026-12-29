import db from '../../config/database';
import { financeService } from '../finance/finance.service';
import { logger } from '../../shared/logger';
import { scoped } from '../../shared/companyScope';
import { currentCompanyId } from '../../shared/companyContext';

export const dashboardService = {
  // Retorna resumo de faturamento, lucro projetado, ticket médio e total de orçamentos aprovados/OS
  async getSummary(startDate: Date, endDate: Date) {
    try {
      const sDate = startDate ? startDate.toISOString() : new Date(Date.now() - 30 * 86400000).toISOString();
      const eDate = endDate ? endDate.toISOString() : new Date().toISOString();

      const result = await scoped('budgets')
        .whereIn('status', ['APROVADO_OS_GERADA'])
        .whereNull('deleted_at')
        .where('created_at', '>=', sDate)
        .where('created_at', '<=', eDate)
        .select(
          db.raw('COUNT(*) as total_os'),
          db.raw('COALESCE(SUM(total), 0) as faturamento'),
          db.raw('COALESCE(SUM(total * 0.4), 0) as lucro'), // Estimativa de 40% de lucro
          db.raw('COALESCE(AVG(total), 0) as ticket_medio')
        )
        .first();

      const totalOsRaw = Number(result?.total_os);
      const revenueRaw = Number(result?.faturamento);
      const profitRaw = Number(result?.lucro);
      const avgTicketRaw = Number(result?.ticket_medio);

      return {
        totalOS: isNaN(totalOsRaw) ? 0 : totalOsRaw,
        revenue: isNaN(revenueRaw) ? 0 : revenueRaw,
        profit: isNaN(profitRaw) ? 0 : profitRaw,
        averageTicket: isNaN(avgTicketRaw) ? 0 : avgTicketRaw
      };
    } catch (error: any) {
      logger.error('Erro em dashboard.getSummary:', { error: error?.message, stack: error?.stack, startDate, endDate });
      throw error;
    }
  },

  // Retorna receita por período especificado
  async getRevenueChart(period: string = '30d') {
    try {
      const now = new Date();
      let startDate = new Date();
      let groupByDay = false;

      if (period === '7d') {
        startDate.setDate(now.getDate() - 7);
        groupByDay = true;
      } else if (period === '30d') {
        startDate.setDate(now.getDate() - 30);
        groupByDay = true;
      } else if (period === '90d') {
        startDate.setMonth(now.getMonth() - 3);
      } else if (period === '12m') {
        startDate.setFullYear(now.getFullYear() - 1);
      } else {
        startDate.setDate(now.getDate() - 30);
        groupByDay = true;
      }

      startDate.setHours(0, 0, 0, 0);

      const budgets = await scoped('budgets')
        .whereIn('status', ['APROVADO_OS_GERADA'])
        .whereNull('deleted_at')
        .where('created_at', '>=', startDate.toISOString())
        .select('created_at', 'total');

      const map = new Map<string, number>();

      if (groupByDay) {
        const days = period === '7d' ? 7 : 30;
        for (let i = days - 1; i >= 0; i--) {
          const d = new Date();
          d.setDate(d.getDate() - i);
          const dayLabel = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
          map.set(dayLabel, 0);
        }
      } else {
        const monthsBack = period === '90d' ? 3 : 12;
        for (let i = monthsBack - 1; i >= 0; i--) {
          // Dia 1 antes de voltar os meses: em 29, 30 ou 31, "29 de fevereiro"
          // viraria 1º de março e fevereiro sumiria do gráfico.
          const d = new Date();
          d.setDate(1);
          d.setMonth(d.getMonth() - i);
          const monthLabel = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
          map.set(monthLabel, 0);
        }
      }

      (budgets || []).forEach((b: any) => {
        if (b.created_at) {
          const d = new Date(b.created_at);
          const label = groupByDay
            ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
            : d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
          const current = map.get(label) || 0;
          map.set(label, current + Number(b.total || 0));
        }
      });

      return Array.from(map.entries()).map(([name, value]) => ({
        name,
        value
      }));
    } catch (error: any) {
      logger.error('Erro em dashboard.getRevenueChart:', { error: error?.message, stack: error?.stack, period });
      throw error;
    }
  },

  // Top produtos mais vendidos baseado nos itens do orçamento
  async getTopProducts(startDate: Date, endDate: Date, limit: number = 5) {
    try {
      const sDate = startDate ? startDate.toISOString() : new Date(Date.now() - 30 * 86400000).toISOString();
      const eDate = endDate ? endDate.toISOString() : new Date().toISOString();

      const rows = await scoped('budget_items as bi')
        .join('budgets as b', 'bi.budget_id', 'b.id')
        .whereIn('b.status', ['APROVADO_OS_GERADA'])
        .whereNull('b.deleted_at')
        .where('b.created_at', '>=', sDate)
        .where('b.created_at', '<=', eDate)
        .select('bi.description as name')
        .count('* as count')
        .groupBy('bi.description')
        .orderBy('count', 'desc')
        .limit(limit);

      return rows.map((r: any) => {
        const countRaw = Number(r.count);
        return {
          name: r.name || 'Desconhecido',
          value: isNaN(countRaw) ? 0 : countRaw
        };
      });
    } catch (error: any) {
      logger.error('Erro em dashboard.getTopProducts:', { error: error?.message, stack: error?.stack, startDate, endDate, limit });
      throw error;
    }
  },

  // Títulos pendentes, a vencer e vencidos
  async getPendingPayments() {
    // Fora de uma requisição não há empresa: o erro sobe em vez de virar zeros.
    currentCompanyId();
    try {
      const financeSummary = await financeService.getSummary();
      const receivables = await financeService.getReceivables({});
      
      const overdueList = (receivables || [])
        .filter((r: any) => r.payment_status === 'VENCIDO')
        .slice(0, 5)
        .map((r: any) => ({
          id: r.id,
          description: r.order_number ? `OS #${r.order_number} - ${r.client_name}` : `Orçamento #${r.budget_number || ''} - ${r.client_name}`,
          amount: r.balance,
          due_date: r.due_date || r.scheduled_for || new Date().toISOString()
        }));

      return {
        totalPending: financeSummary?.total_open || 0,
        dueSoon: financeSummary?.total_upcoming || 0,
        overdueTotal: financeSummary?.total_overdue || 0,
        overdueList: overdueList
      };
    } catch (error: any) {
      logger.error('Erro em dashboard.getPendingPayments:', { error: error?.message, stack: error?.stack });
      return {
        totalPending: 0,
        dueSoon: 0,
        overdueTotal: 0,
        overdueList: []
      };
    }
  },

  // Retorna os 5 templates mais usados nos últimos 90 dias
  async getFrequentBudgets() {
    // Fora de uma requisição não há empresa: o erro sobe em vez de virar lista vazia.
    currentCompanyId();
    try {
      const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000).toISOString();
      const rows = await scoped('budget_items as bi')
        .join('budgets as b', 'bi.budget_id', 'b.id')
        .join('product_templates as pt', 'bi.product_id', 'pt.id')
        .leftJoin('glass_prices as gp', 'pt.default_glass_id', 'gp.id')
        .whereIn('b.status', ['APROVADO_OS_GERADA'])
        .whereNull('b.deleted_at')
        .where('b.created_at', '>=', ninetyDaysAgo)
        .select(
          'pt.id as template_id',
          'pt.name as template_name',
          'pt.category',
          'gp.id as glass_id',
          'gp.name as glass_name',
          db.raw('COUNT(DISTINCT b.id) as use_count'),
          db.raw('AVG(bi.total_price) as avg_price')
        )
        .groupBy('pt.id', 'pt.name', 'pt.category', 'gp.id', 'gp.name')
        .orderBy('use_count', 'desc')
        .limit(5);

      return rows.map((r: any) => ({
        template_id: r.template_id,
        name: r.template_name,
        category: r.category || 'BOX',
        use_count: Number(r.use_count || 0),
        avg_price: Math.round(Number(r.avg_price || 0) * 100) / 100,
        default_glass_id: r.glass_id || null,
        glass_name: r.glass_name || null
      }));
    } catch (error: any) {
      logger.error('Erro em dashboard.getFrequentBudgets:', { error: error?.message, stack: error?.stack });
      return [];
    }
  }
};
