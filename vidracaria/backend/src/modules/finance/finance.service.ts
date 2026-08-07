import db from '../../config/database';
import { RegisterPaymentSchema } from './finance.schema';
import { Decimal } from 'decimal.js';

export const financeService = {
  async getReceivables(filters: { status?: string, start?: string, end?: string, search?: string }) {
    let query = db('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .leftJoin('payments', 'work_orders.id', 'payments.order_id')
      .whereNull('work_orders.deleted_at')
      .select(
        'work_orders.id',
        'work_orders.number as order_number',
        'work_orders.status',
        'work_orders.scheduled_for',
        'budgets.total',
        'clients.name as client_name',
        'clients.phone as client_phone'
      )
      .sum('payments.amount as total_paid')
      .groupBy(
        'work_orders.id',
        'work_orders.number',
        'work_orders.status',
        'work_orders.scheduled_for',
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
    return rows.map((r: any) => {
      const total = new Decimal(r.total || 0);
      const paid = new Decimal(r.total_paid || 0);
      const balance = total.minus(paid);
      
      let paymentStatus = 'AGUARDANDO_COBRANCA';
      if (balance.lte(0)) {
        paymentStatus = 'PAGO';
      } else if (r.scheduled_for && new Date(r.scheduled_for) < new Date()) {
        paymentStatus = 'VENCIDO';
      } else if (r.status === 'CONCLUIDO_AGUARDANDO_PAGAMENTO') {
         paymentStatus = 'AGUARDANDO_COBRANCA';
      } else {
         paymentStatus = 'A_VENCER';
      }

      return {
        ...r,
        total: total.toNumber(),
        total_price: total.toNumber(),
        total_paid: paid.toNumber(),
        balance: balance.toNumber(),
        predicted_installation_date: r.scheduled_for,
        payment_status: paymentStatus
      };
    });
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
        } else if (r.scheduled_for) {
          const predDate = new Date(r.scheduled_for);
          if (predDate >= now && predDate <= next30Days) {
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

  async registerPayment(data: any) {
    const validated = RegisterPaymentSchema.parse(data);

    // Get order and total price
    const order = await db('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .where('work_orders.id', validated.order_id)
      .select('work_orders.*', 'budgets.total')
      .first();

    if (!order) throw new Error("Ordem de Serviço não encontrada");

    // Get sum of previous payments
    const payments = await db('payments').where('order_id', order.id).sum('amount as total_paid').first();
    const totalPaid = new Decimal(payments?.total_paid || 0);
    const totalPrice = new Decimal(order.total || 0);
    const balance = totalPrice.minus(totalPaid);

    const paymentAmount = new Decimal(validated.amount);

    if (paymentAmount.gt(balance)) {
      throw new Error(`O valor do pagamento (R$ ${paymentAmount.toFixed(2)}) não pode ser superior ao saldo devedor (R$ ${balance.toFixed(2)}).`);
    }

    const newBalance = balance.minus(paymentAmount);

    await db.transaction(async (trx) => {
      await trx('payments').insert(validated);

      if (newBalance.lte(0)) {
        await trx('work_orders').where('id', order.id).update({ 
          status: 'FINALIZADO',
          updated_at: new Date()
        });

        await trx('order_events').insert({
          order_id: order.id,
          status_from: order.status,
          status_to: 'FINALIZADO',
        });
      } else {
        await trx('order_events').insert({
          order_id: order.id,
          status_from: order.status,
          status_to: order.status,
        });
      }
    });

    return { success: true, remaining_balance: newBalance.toNumber() };
  },

  async sendBill(orderId: string) {
    const order = await db('work_orders')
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

    const payments = await db('payments').where('order_id', orderId).sum('amount as total_paid').first();
    const balance = new Decimal(order.total).minus(payments?.total_paid || 0);

    if (balance.lte(0)) {
      throw new Error("Esta OS já está totalmente paga.");
    }

    const photo = await db('install_photos')
      .where('order_id', orderId)
      .orderBy('taken_at', 'desc')
      .first();

    const photoText = photo ? ` (Confira a foto do serviço em anexo no sistema)` : '';

    const msg = `Olá ${order.client_name.split(' ')[0]}! O serviço referente à OS #${order.order_number} foi concluído${photoText}. O saldo restante é de R$ ${balance.toFixed(2)}. Chave Pix celular: 11999999999. Obrigado!`;
    const encodedMsg = encodeURIComponent(msg);
    const cleanPhone = order.client_phone?.replace(/\D/g, '') || '';
    
    const whatsappUrl = `https://wa.me/55${cleanPhone}?text=${encodedMsg}`;

    await db('order_events').insert({
      order_id: orderId,
      status_from: order.status,
      status_to: order.status,
    });

    return { url: whatsappUrl };
  }
};
