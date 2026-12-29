import db from '../../config/database';
import { scoped, withCompany } from '../../shared/companyScope';
import { RegisterPaymentSchema } from './finance.schema';
import { Decimal } from 'decimal.js';
import { notificationsService } from '../notifications/notifications.service';
import { logger } from '../../shared/logger';

export function generatePaymentMessage(params: {
  clientName: string;
  orderNumber?: string | number;
  balance: number;
  photoText?: string;
  company?: any;
}): string {
  const firstName = params.clientName ? params.clientName.split(' ')[0] : 'Cliente';
  const valFormatted = params.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const photoText = params.photoText || '';
  const osRef = params.orderNumber ? `referente à OS #${params.orderNumber}` : '';

  const company = params.company || {};
  const method = company.default_payment_method || (company.pix_key ? 'PIX' : (company.bank_name ? 'TRANSFERENCIA' : 'PIX'));
  const pixTypeLabel = (company.pix_key_type || 'cpf').toUpperCase();

  let paymentDetails = '';
  if (method === 'PIX' && company.pix_key) {
    paymentDetails = `📌 Dados para Pagamento:\nPIX (${pixTypeLabel}): ${company.pix_key}`;
  } else if (method === 'TRANSFERENCIA' && company.bank_name) {
    paymentDetails = `📌 Dados para Pagamento:\nBanco: ${company.bank_name} | Ag: ${company.bank_agency || '—'} | Conta: ${company.bank_account || '—'} (${company.bank_account_type || 'corrente'})`;
  } else if (company.pix_key) {
    paymentDetails = `📌 Dados para Pagamento:\nPIX (${pixTypeLabel}): ${company.pix_key}`;
  } else if (company.bank_name) {
    paymentDetails = `📌 Dados para Pagamento:\nBanco: ${company.bank_name} | Ag: ${company.bank_agency || '—'} | Conta: ${company.bank_account || '—'}`;
  } else {
    paymentDetails = `📌 Dados para Pagamento:\nEntre em contato conosco para obter os dados bancários/PIX.`;
  }

  const instructionsText = company.payment_instructions ? `\n\n${company.payment_instructions}` : '';

  return `Olá ${firstName}! O serviço ${osRef} foi concluído${photoText}.\n\n💰 Valor: R$ ${valFormatted}\n\n${paymentDetails}${instructionsText}\n\nApós o pagamento, favor enviar o comprovante por este WhatsApp. Obrigado!`;
}

export const financeService = {
  // ... rest of financeService methods
  async getReceivables(filters: { status?: string, start?: string, end?: string, search?: string }) {
    let query = scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .leftJoin('payments', 'work_orders.id', 'payments.order_id')
      .whereNull('work_orders.deleted_at')
      .select(
        'work_orders.id',
        'work_orders.number as order_number',
        'work_orders.status',
        'work_orders.scheduled_for',
        'work_orders.due_date',
        'budgets.total',
        'budgets.id as budget_id',
        'clients.name as client_name',
        'clients.phone as client_phone'
      )
      .sum('payments.amount as total_paid')
      .groupBy(
        'work_orders.id',
        'work_orders.number',
        'work_orders.status',
        'work_orders.scheduled_for',
        'work_orders.due_date',
        'budgets.id',
        'budgets.total',
        'clients.id',
        'clients.name',
        'clients.phone'
      )
      .orderBy('work_orders.scheduled_for', 'asc');

    if (filters.status) {
      query = query.where('work_orders.status', filters.status);
    }
    if (filters.start) {
      query = query.where('work_orders.scheduled_for', '>=', filters.start);
    }
    if (filters.end) {
      query = query.where('work_orders.scheduled_for', '<=', filters.end);
    }
    if (filters.search) {
      query = query.where('clients.name', 'ilike', `%${filters.search}%`);
    }

    const rows = await query;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return rows.map((r: any) => {
      const total = new Decimal(r.total || 0);
      const paid = new Decimal(r.total_paid || 0);
      const balance = total.minus(paid);
      
      const effectiveDueDate = r.due_date ? new Date(r.due_date) : (r.scheduled_for ? new Date(r.scheduled_for) : null);
      
      let paymentStatus = 'AGUARDANDO_COBRANCA';
      if (balance.lte(0)) {
        paymentStatus = 'PAGO';
      } else if (effectiveDueDate && effectiveDueDate < today) {
        paymentStatus = 'VENCIDO';
      } else if (r.status === 'CONCLUIDO_AGUARDANDO_PAGAMENTO') {
        paymentStatus = 'AGUARDANDO_COBRANCA';
      } else {
        paymentStatus = 'A_VENCER';
      }

      return {
        ...r,
        due_date: r.due_date || null,
        total: total.toNumber(),
        total_price: total.toNumber(),
        total_paid: paid.toNumber(),
        balance: balance.toNumber(),
        predicted_installation_date: r.scheduled_for,
        payment_status: paymentStatus
      };
    });
  },

  async registerPayment(data: any) {
    const validated = RegisterPaymentSchema.parse(data);

    // Get order and total price
    const order = await scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .where('work_orders.id', validated.order_id)
      .select('work_orders.*', 'budgets.total')
      .first();

    if (!order) throw new Error("Ordem de Serviço não encontrada");

    // Get sum of previous payments
    const payments = await scoped('payments').where('order_id', order.id).whereNull('deleted_at').sum('amount as total_paid').first();
    const totalPaid = new Decimal(payments?.total_paid || 0);
    const totalPrice = new Decimal(order.total || 0);
    const balance = totalPrice.minus(totalPaid);

    const paymentAmount = new Decimal(validated.amount);

    if (paymentAmount.gt(balance)) {
      throw new Error(`O valor do pagamento (R$ ${paymentAmount.toFixed(2)}) não pode ser superior ao saldo devedor (R$ ${balance.toFixed(2)}).`);
    }

    const newBalance = balance.minus(paymentAmount);

    await db.transaction(async (trx) => {
      await trx('payments').insert(withCompany(validated));

      if (newBalance.lte(0)) {
        await scoped('work_orders', trx).where('id', order.id).update({ 
          status: 'FINALIZADO',
          updated_at: new Date()
        });

        await trx('order_events').insert(withCompany({
          order_id: order.id,
          status_from: order.status,
          status_to: 'FINALIZADO',
        }));
      } else {
        await trx('order_events').insert(withCompany({
          order_id: order.id,
          status_from: order.status,
          status_to: order.status,
        }));
      }
    });

    const formattedAmount = paymentAmount.toNumber().toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    await notificationsService.createNotification({
      title: 'Pagamento Recebido',
      message: `Pagamento de ${formattedAmount} recebido para a OS #${order.number || ''}`,
      type: 'INFO',
      link: '/finance'
    }).catch(() => {});

    return { success: true, remaining_balance: newBalance.toNumber() };
  },

  async sendBill(orderId: string) {
    const order = await scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .where('work_orders.id', orderId)
      .select(
        'work_orders.id',
        'work_orders.number as order_number',
        'work_orders.status',
        'budgets.total',
        'clients.name as client_name',
        'clients.phone as client_phone'
      )
      .first();

    if (!order) throw new Error("Ordem de serviço não encontrada");

    const payments = await scoped('payments').where('order_id', orderId).whereNull('deleted_at').sum('amount as total_paid').first();
    const balance = new Decimal(order.total).minus(payments?.total_paid || 0);

    if (balance.lte(0)) {
      throw new Error("Esta OS já está totalmente paga.");
    }

    const photo = await scoped('install_photos')
      .where('order_id', orderId)
      .orderBy('taken_at', 'desc')
      .first();

    const companyQuery = scoped('company_settings') as any;
    const company = companyQuery && typeof companyQuery.first === 'function' ? await companyQuery.first().catch(() => null) : null;

    const photoText = photo ? ` (Confira a foto do serviço em anexo no sistema)` : '';
    const msg = generatePaymentMessage({
      clientName: order.client_name,
      orderNumber: order.order_number,
      balance: balance.toNumber(),
      photoText,
      company
    });

    const encodedMsg = encodeURIComponent(msg);
    const cleanPhone = order.client_phone?.replace(/\D/g, '') || '';
    
    const whatsappUrl = `https://wa.me/55${cleanPhone}?text=${encodedMsg}`;

    await db('order_events').insert(withCompany({
      order_id: orderId,
      status_from: order.status,
      status_to: order.status,
    }));

    return {
      url: whatsappUrl,
      has_pix: Boolean(company?.pix_key),
      message: msg,
      company: company || null
    };
  },

  async getPaidAccounts(filters: { start?: string, end?: string, search?: string }) {
    let query = scoped('payments')
      .join('work_orders', 'payments.order_id', 'work_orders.id')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .whereNull('payments.deleted_at')
      .whereNull('work_orders.deleted_at')
      .select(
        'payments.id as payment_id',
        'payments.amount',
        'payments.method as payment_method',
        'payments.paid_at',
        'work_orders.id as order_id',
        'work_orders.number as order_number',
        'work_orders.status as order_status',
        'budgets.total as total_price',
        'clients.name as client_name',
        'clients.phone as client_phone'
      )
      .orderBy('payments.paid_at', 'desc');

    if (filters.start) {
      const s = filters.start.length === 10 ? `${filters.start} 00:00:00` : filters.start;
      query = query.where('payments.paid_at', '>=', s);
    }
    if (filters.end) {
      const e = filters.end.length === 10 ? `${filters.end} 23:59:59.999` : filters.end;
      query = query.where('payments.paid_at', '<=', e);
    }
    if (filters.search && filters.search.trim() !== '') {
      const searchVal = `%${filters.search.trim().toLowerCase()}%`;
      query = query.whereRaw('LOWER(clients.name) LIKE ?', [searchVal]);
    }

    const rows = await query;
    const totalReceived = rows.reduce((sum: number, r: any) => sum + Number(r.amount || 0), 0);

    return {
      rows,
      total_received: totalReceived
    };
  },

  async getSummary() {
    const receivables = await this.getReceivables({});
    
    let totalOpen = new Decimal(0);
    let totalOverdue = new Decimal(0);
    let totalUpcoming = new Decimal(0);

    const now = new Date();
    const next30Days = new Date();
    next30Days.setDate(now.getDate() + 30);

    receivables.forEach(r => {
      if (r.balance > 0 && r.status !== 'FINALIZADO') {
        const bal = new Decimal(r.balance);
        totalOpen = totalOpen.plus(bal);

        if (r.payment_status === 'VENCIDO') {
          totalOverdue = totalOverdue.plus(bal);
        } else {
          const targetDate = r.due_date ? new Date(r.due_date) : (r.scheduled_for ? new Date(r.scheduled_for) : null);
          if (targetDate && targetDate >= now && targetDate <= next30Days) {
            totalUpcoming = totalUpcoming.plus(bal);
          }
        }
      }
    });

    return {
      total_open: totalOpen.toNumber(),
      total_overdue: totalOverdue.toNumber(),
      total_upcoming: totalUpcoming.toNumber()
    };
  },

  async getHistory(filters: { period?: string, type?: string, start?: string, end?: string, client_id?: string, page?: number, limit?: number }) {
    try {
      const page = Number(filters.page || 1);
      const limit = Number(filters.limit || 50);
      const offset = (page - 1) * limit;

      const budgetSubquery = scoped('budgets')
        .join('clients', 'budgets.client_id', 'clients.id')
        .whereNull('budgets.deleted_at')
        .select(
          db.raw("CAST('ORCAMENTO' AS TEXT) as type"),
          'budgets.created_at as date',
          db.raw("CAST(clients.id AS TEXT) as client_id"),
          'clients.name as client_name',
          db.raw("CAST(budgets.number AS TEXT) as ref_number"),
          db.raw("CAST('' AS TEXT) as payment_method"),
          db.raw("CAST(budgets.total AS NUMERIC) as value"),
          db.raw("CAST(budgets.status AS TEXT) as status"),
          db.raw("CAST(budgets.id AS TEXT) as id")
        );

      const orderSubquery = scoped('work_orders')
        .join('budgets', 'work_orders.budget_id', 'budgets.id')
        .join('clients', 'budgets.client_id', 'clients.id')
        .whereNull('work_orders.deleted_at')
        .select(
          db.raw("CAST('ORDEM_SERVICO' AS TEXT) as type"),
          'work_orders.created_at as date',
          db.raw("CAST(clients.id AS TEXT) as client_id"),
          'clients.name as client_name',
          db.raw("CAST(work_orders.number AS TEXT) as ref_number"),
          db.raw("CAST('' AS TEXT) as payment_method"),
          db.raw("CAST(budgets.total AS NUMERIC) as value"),
          db.raw("CAST(work_orders.status AS TEXT) as status"),
          db.raw("CAST(work_orders.id AS TEXT) as id")
        );

      const paymentSubquery = scoped('payments')
        .join('work_orders', 'payments.order_id', 'work_orders.id')
        .join('budgets', 'work_orders.budget_id', 'budgets.id')
        .join('clients', 'budgets.client_id', 'clients.id')
        .whereNull('payments.deleted_at')
        .whereNull('work_orders.deleted_at')
        .select(
          db.raw("CAST('PAGAMENTO' AS TEXT) as type"),
          'payments.paid_at as date',
          db.raw("CAST(clients.id AS TEXT) as client_id"),
          'clients.name as client_name',
          db.raw("CAST(work_orders.number AS TEXT) as ref_number"),
          db.raw("CAST(payments.method AS TEXT) as payment_method"),
          db.raw("CAST(payments.amount AS NUMERIC) as value"),
          db.raw("CAST('PAGO' AS TEXT) as status"),
          db.raw("CAST(payments.id AS TEXT) as id")
        );

      let unionQuery = db.from(budgetSubquery.unionAll([orderSubquery, paymentSubquery]).as('history'));

      if (filters.type && filters.type !== 'all') {
        unionQuery = unionQuery.where('type', filters.type);
      }
      if (filters.client_id) {
        const isUuid = /^[0-9a-f-]{36}$/i.test(filters.client_id);
        if (isUuid) {
          unionQuery = unionQuery.where('client_id', filters.client_id);
        } else {
          const escapedName = filters.client_id.replace(/[%_]/g, '\\$&');
          unionQuery = unionQuery.where('client_name', 'ilike', `%${escapedName}%`);
        }
      }

      if (filters.start) {
        const s = filters.start.length === 10 ? `${filters.start} 00:00:00` : filters.start;
        unionQuery = unionQuery.where('date', '>=', s);
      }

      if (filters.end) {
        const e = filters.end.length === 10 ? `${filters.end} 23:59:59.999` : filters.end;
        unionQuery = unionQuery.where('date', '<=', e);
      }

      if (filters.period && filters.period !== 'all' && !filters.start && !filters.end) {
        const now = new Date();
        if (filters.period === '30days') {
          const d = new Date();
          d.setDate(d.getDate() - 30);
          unionQuery = unionQuery.where('date', '>=', d);
        } else if (filters.period === 'this_month') {
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          unionQuery = unionQuery.where('date', '>=', start);
        } else if (filters.period === 'last_month') {
          const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
          unionQuery = unionQuery.where('date', '>=', start).where('date', '<=', end);
        }
      }

      const countRes = await unionQuery.clone().count('* as total').first();
      const total = Number((countRes as any)?.total || 0);

      const rows = await unionQuery
        .orderBy('date', 'desc')
        .limit(limit)
        .offset(offset);

      const formattedRows = rows.map((r: any) => {
        let description = '';
        if (r.type === 'ORCAMENTO') {
          const num = r.ref_number ? `#${String(r.ref_number).padStart(4, '0')}` : `#${String(r.id).substring(0, 6)}`;
          description = `Orçamento ${num} criado`;
        } else if (r.type === 'ORDEM_SERVICO') {
          const num = r.ref_number ? `#${String(r.ref_number).padStart(4, '0')}` : `#${String(r.id).substring(0, 6)}`;
          description = `OS ${num} - ${r.status || ''}`;
        } else if (r.type === 'PAGAMENTO') {
          const num = r.ref_number ? `#${String(r.ref_number).padStart(4, '0')}` : '';
          description = `Pagamento OS ${num} (${r.payment_method || 'PIX'})`;
        }
        return {
          ...r,
          description
        };
      });

      return {
        data: formattedRows,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      };
    } catch (error: any) {
      logger.error('Erro em finance.getHistory:', { error: error?.message, stack: error?.stack, filters });
      throw error;
    }
  },

  async getOverview() {
    const receivables = await this.getReceivables({});

    let totalPending = new Decimal(0);
    let overdueCount = 0;
    let overdueTotal = new Decimal(0);
    let totalExpectedNextMonth = new Decimal(0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startNextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const endNextMonth = new Date(today.getFullYear(), today.getMonth() + 2, 0, 23, 59, 59);

    receivables.forEach(r => {
      if (r.balance > 0 && r.status !== 'FINALIZADO') {
        const bal = new Decimal(r.balance);
        totalPending = totalPending.plus(bal);

        if (r.payment_status === 'VENCIDO') {
          overdueCount++;
          overdueTotal = overdueTotal.plus(bal);
        } else {
          const targetDate = r.due_date ? new Date(r.due_date) : (r.scheduled_for ? new Date(r.scheduled_for) : null);
          if (targetDate && targetDate >= startNextMonth && targetDate <= endNextMonth) {
            totalExpectedNextMonth = totalExpectedNextMonth.plus(bal);
          }
        }
      }
    });

    const startCurrentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59);

    const currentMonthPayments = await scoped('payments')
      .whereNull('deleted_at')
      .where('paid_at', '>=', startCurrentMonth)
      .where('paid_at', '<=', endCurrentMonth)
      .sum('amount as total')
      .first();

    const monthlyIncome = Number(currentMonthPayments?.total || 0);

    const topClients = await scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .whereNull('work_orders.deleted_at')
      .whereIn('budgets.status', ['APROVADO_OS_GERADA', 'ENVIADO_AGUARDANDO_APROVACAO'])
      .select('clients.name')
      .sum('budgets.total as total_amount')
      .count('work_orders.id as total_orders')
      .groupBy('clients.id', 'clients.name')
      .orderBy('total_amount', 'desc')
      .limit(5);

    const last6Months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const endD = new Date(today.getFullYear(), today.getMonth() - i + 1, 0, 23, 59, 59);
      const monthLabel = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });

      const sumRes = await scoped('payments')
        .whereNull('deleted_at')
        .where('paid_at', '>=', d)
        .where('paid_at', '<=', endD)
        .sum('amount as total')
        .first();

      last6Months.push({
        month: monthLabel,
        total: Number(sumRes?.total || 0)
      });
    }

    return {
      summary: {
        total_pending: totalPending.toNumber(),
        overdue_count: overdueCount,
        overdue_total: overdueTotal.toNumber(),
        total_expected_next_month: totalExpectedNextMonth.toNumber(),
        monthly_income: monthlyIncome
      },
      top_clients: topClients.map((c: any) => ({
        name: c.name,
        total_amount: Number(c.total_amount || 0),
        total_orders: Number(c.total_orders || 0)
      })),
      monthly_sales: last6Months
    };
  }
};
