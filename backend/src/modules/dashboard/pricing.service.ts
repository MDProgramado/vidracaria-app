import db from '../../config/database';
import { notificationsService } from '../notifications/notifications.service';
import { logger } from '../../shared/logger';
import { scoped } from '../../shared/companyScope';

export interface PricingInsightItem {
  product_id?: string | null;
  product_name: string;
  category: string;
  total_budgets: number;
  avg_price: number;
  min_price: number;
  max_price: number;
  table_price: number;
  variance_pct: number;
  trend: 'BELOW_TABLE' | 'ABOVE_TABLE' | 'NEAR_TABLE' | 'EXACT_TABLE';
  recent_budgets?: Array<{
    budget_id: string;
    number: number | string;
    client_name: string;
    date: string;
    price: number;
  }>;
}

export interface PricingInsightsSummary {
  most_sold?: { name: string; count: number };
  highest_variance?: { name: string; variance_pct: number };
  most_stable?: { name: string; variance_pct: number };
}

export interface PricingInsightsResponse {
  summary: PricingInsightsSummary;
  items: PricingInsightItem[];
}

export const pricingService = {
  async getPricingInsights(period: string = 'all'): Promise<PricingInsightsResponse> {
    try {
      let dateFilter: Date | null = null;
      const now = new Date();

      if (period === '7d') {
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (period === '30d') {
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      } else if (period === '90d') {
        dateFilter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      } else if (period === '12m') {
        dateFilter = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
      }

      // Fetch all items from approved budgets
      let qb = scoped('budget_items as bi')
        .join('budgets as b', 'bi.budget_id', 'b.id')
        .join('clients as c', 'b.client_id', 'c.id')
        .leftJoin('product_templates as pt', 'bi.product_id', 'pt.id')
        .leftJoin('glass_prices as gp', 'pt.default_glass_id', 'gp.id')
        .where('b.status', 'APROVADO_OS_GERADA')
        .whereNull('b.deleted_at');

      if (dateFilter) {
        qb = qb.where('b.created_at', '>=', dateFilter.toISOString());
      }

      const rows = await qb.select(
        'b.id as budget_id',
        'b.number as budget_number',
        'b.created_at as budget_date',
        'c.name as client_name',
        'bi.product_id',
        'bi.description',
        'bi.total_price',
        'bi.unit_price',
        'pt.name as template_name',
        'pt.category as template_category',
        'gp.sell_price as glass_sell_price'
      );

      // Group items by product identifier (template_name or description)
      const grouped = new Map<string, {
        productId?: string | null;
        productName: string;
        category: string;
        tablePrice: number;
        items: Array<{
          budget_id: string;
          number: number | string;
          client_name: string;
          date: string;
          price: number;
        }>;
      }>();

      for (const row of rows) {
        const name = (row.template_name || row.description || 'Produto Sem Nome').trim();
        const category = row.template_category || 'Geral';
        const itemPrice = Number(row.total_price || row.unit_price || 0);

        if (!grouped.has(name)) {
          grouped.set(name, {
            productId: row.product_id || null,
            productName: name,
            category,
            tablePrice: Number(row.glass_sell_price || 0),
            items: []
          });
        }

        const group = grouped.get(name)!;
        group.items.push({
          budget_id: row.budget_id,
          number: row.budget_number || row.budget_id.substring(0, 8),
          client_name: row.client_name,
          date: row.budget_date,
          price: itemPrice
        });

        // Fallback table price if glass_sell_price is missing
        if (!group.tablePrice && itemPrice > 0) {
          group.tablePrice = itemPrice;
        }
      }

      const items: PricingInsightItem[] = [];

      for (const [productName, group] of grouped.entries()) {
        const totalBudgets = group.items.length;
        if (totalBudgets === 0) continue;

        const prices = group.items.map(i => i.price);
        const sum = prices.reduce((acc, p) => acc + p, 0);
        const avgPrice = Math.round((sum / totalBudgets) * 100) / 100;
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        const tablePrice = group.tablePrice > 0 ? group.tablePrice : avgPrice;

        let variancePct = 0;
        if (tablePrice > 0) {
          variancePct = Math.round(((avgPrice - tablePrice) / tablePrice * 100) * 10) / 10;
        }

        let trend: PricingInsightItem['trend'] = 'EXACT_TABLE';
        if (variancePct <= -10) {
          trend = 'BELOW_TABLE';
        } else if (variancePct >= 10) {
          trend = 'ABOVE_TABLE';
        } else if (variancePct !== 0) {
          trend = 'NEAR_TABLE';
        }

        // Sort recent budgets by date desc (limit 5)
        const recentBudgets = [...group.items]
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
          .slice(0, 5);

        items.push({
          product_id: group.productId,
          product_name: productName,
          category: group.category,
          total_budgets: totalBudgets,
          avg_price: avgPrice,
          min_price: minPrice,
          max_price: maxPrice,
          table_price: tablePrice,
          variance_pct: variancePct,
          trend,
          recent_budgets: recentBudgets
        });
      }

      // Sort items by total_budgets desc
      items.sort((a, b) => b.total_budgets - a.total_budgets);

      // Compute Quick Insights Summary
      let mostSold: PricingInsightsSummary['most_sold'] = undefined;
      let highestVariance: PricingInsightsSummary['highest_variance'] = undefined;
      let mostStable: PricingInsightsSummary['most_stable'] = undefined;

      if (items.length > 0) {
        // Most Sold
        const sortedByCount = [...items].sort((a, b) => b.total_budgets - a.total_budgets);
        mostSold = {
          name: sortedByCount[0].product_name,
          count: sortedByCount[0].total_budgets
        };

        // Highest Variance (Most below table)
        const sortedByVariance = [...items].sort((a, b) => a.variance_pct - b.variance_pct);
        highestVariance = {
          name: sortedByVariance[0].product_name,
          variance_pct: sortedByVariance[0].variance_pct
        };

        // Most Stable (Closest to 0)
        const sortedByStability = [...items].sort((a, b) => Math.abs(a.variance_pct) - Math.abs(b.variance_pct));
        mostStable = {
          name: sortedByStability[0].product_name,
          variance_pct: sortedByStability[0].variance_pct
        };
      }

      return {
        summary: {
          most_sold: mostSold,
          highest_variance: highestVariance,
          most_stable: mostStable
        },
        items
      };
    } catch (error: any) {
      logger.error('Erro em pricingService.getPricingInsights:', { error: error?.message, stack: error?.stack, period });
      throw error;
    }
  },

  async checkPricingAlerts(): Promise<void> {
    try {
      const insights = await this.getPricingInsights('all');
      for (const item of insights.items) {
        if (item.total_budgets >= 5 && item.variance_pct <= -20) {
          const alertMessage = `⚠️ ${item.product_name} está ${Math.abs(item.variance_pct)}% abaixo da tabela. Considere ajustar o preço.`;
          
          // Check if notification already exists to avoid duplicates
          const existing = await scoped('notifications')
            .where('message', 'like', `%${item.product_name}%`)
            .where('type', 'WARNING')
            .where('read', false)
            .first();

          if (!existing) {
            await notificationsService.createNotification({
              title: '⚠️ Alerta de Preço Praticado',
              message: alertMessage,
              type: 'WARNING',
              link: '/dashboard/pricing'
            });
          }
        }
      }
    } catch (error: any) {
      logger.error('Erro ao verificar alertas de preços:', { error: error?.message });
    }
  }
};
