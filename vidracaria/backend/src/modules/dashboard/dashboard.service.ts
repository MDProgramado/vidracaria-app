import db from '../../config/database';
import { financeService } from '../finance/finance.service';

export const dashboardService = {
  // Retorna resumo de faturamento, lucro projetado, ticket médio e total de orçamentos aprovados/OS
  async getSummary(startDate: Date, endDate: Date) {
    // Faturamento e Orçamentos baseados em orçamentos APROVADOS (status = 'APROVADO_OS_GERADA')
    const result = await db('budgets')
      .whereIn('status', ['APROVADO_OS_GERADA'])
      .whereBetween('created_at', [startDate, endDate])
      .select(
        db.raw('COUNT(*) as total_os'),
        db.raw('COALESCE(SUM(total), 0) as faturamento'),
        db.raw('COALESCE(SUM(total * 0.4), 0) as lucro'), // Estimativa de 40% de lucro
        db.raw('COALESCE(AVG(total), 0) as ticket_medio')
      )
      .first();

    return {
      totalOS: parseInt(result?.total_os || '0', 10),
      revenue: parseFloat(result?.faturamento || '0'),
      profit: parseFloat(result?.lucro || '0'),
      averageTicket: parseFloat(result?.ticket_medio || '0')
    };
  },

  // Retorna receita por mês nos últimos 12 meses (usando budgets aprovados)
  async getRevenueChart(monthsBack: number = 12) {
    const clientType = db.client?.config?.client;

    if (clientType === 'sqlite3' || clientType === 'pglite') {
      const rows = await db.raw(`
        SELECT 
          strftime('%m/%Y', created_at) as name,
          COALESCE(SUM(total), 0) as value
        FROM budgets
        WHERE status IN ('APROVADO_OS_GERADA')
        GROUP BY strftime('%m/%Y', created_at)
        ORDER BY name ASC
      `);
      const list = rows.rows || (Array.isArray(rows) ? rows : []);

      return list.map((r: any) => ({
        name: r.name || 'Mês Atual',
        value: parseFloat(r.value || '0')
      }));
    } else {
      // Padrão para PostgreSQL (e mocks de unit test que usam db.raw)
      const query = `
        WITH months AS (
          SELECT generate_series(
            date_trunc('month', CURRENT_DATE - INTERVAL '${monthsBack - 1} months'),
            date_trunc('month', CURRENT_DATE),
            '1 month'::interval
          ) as month
        )
        SELECT 
          to_char(m.month, 'Mon YYYY') as name,
          COALESCE(SUM(b.total), 0) as value
        FROM months m
        LEFT JOIN budgets b ON date_trunc('month', b.created_at) = m.month 
          AND b.status IN ('APROVADO_OS_GERADA')
        GROUP BY m.month
        ORDER BY m.month ASC;
      `;
      const res = await db.raw(query);
      const rows = res.rows || (Array.isArray(res) ? res : []);
      
      return rows.map((r: any) => ({
        name: r.name,
        value: parseFloat(r.value || '0')
      }));
    }
  },

  // Top produtos mais vendidos baseado nos itens do orçamento
  async getTopProducts(startDate: Date, endDate: Date, limit: number = 5) {
    // Usar a coluna real bi.description da tabela budget_items via Knex Query Builder
    const rows = await db('budget_items as bi')
      .join('budgets as b', 'bi.budget_id', 'b.id')
      .whereIn('b.status', ['APROVADO_OS_GERADA'])
      .whereBetween('b.created_at', [startDate, endDate])
      .select('bi.description as name')
      .count('* as count')
      .groupBy('bi.description')
      .orderBy('count', 'desc')
      .limit(limit);

    return rows.map((r: any) => ({
      name: r.name || 'Desconhecido',
      value: parseInt(r.count || '0', 10)
    }));
  },

  // Títulos pendentes, a vencer e vencidos
  async getPendingPayments() {
    // Utilizando o summary real do finance module
    const financeSummary = await financeService.getSummary();
    const receivables = await financeService.getReceivables({});
    
    // Pegar apenas até 5 que estejam vencidos
    const overdueList = receivables
      .filter((r: any) => r.payment_status === 'VENCIDO')
      .slice(0, 5)
      .map((r: any) => ({
        id: r.id,
        description: `OS #${r.order_number} - ${r.client_name}`,
        amount: r.balance,
        due_date: r.scheduled_for
      }));

    return {
      totalPending: financeSummary.total_open,
      dueSoon: financeSummary.total_upcoming,
      overdueTotal: financeSummary.total_overdue,
      overdueList: overdueList
    };
  }
};

