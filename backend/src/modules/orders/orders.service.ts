import Decimal from 'decimal.js';
import db from '../../config/database';
import { scoped, withCompany } from '../../shared/companyScope';
import { CreateOrderSchema, UpdateOrderStatusSchema, AddPurchaseItemSchema } from './orders.schema';
import { notificationsService } from '../notifications/notifications.service';

export const ordersService = {
  async listOrders() {
    return await scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .whereNull('work_orders.deleted_at')
      .select('work_orders.*', 'clients.name as client_name', 'budgets.total')
      .orderBy('work_orders.created_at', 'desc');
  },

  async getKanbanData() {
    const orders = await this.listOrders();
    // Agrupa as OSs por status
    const grouped: Record<string, any[]> = {
      'AGUARDANDO_COMPRA': [],
      'MATERIAIS_COMPRADOS': [],
      'EM_CORTE_MONTAGEM': [],
      'PRONTO_PARA_INSTALACAO': [],
      'EM_INSTALACAO': [],
      'CONCLUIDO_AGUARDANDO_PAGAMENTO': [],
      'FINALIZADO': []
    };

    orders.forEach(o => {
      if (grouped[o.status]) {
        grouped[o.status].push(o);
      }
    });

    return grouped;
  },

  async createOrderFromBudget(budgetId: string, overrideDueDate?: string | null) {
    return await db.transaction(async (trx) => {
      // Verificar se orçamento existe e está aprovado
      const budget = await scoped('budgets', trx).where('id', budgetId).first();
      if (!budget) throw new Error('Orçamento não encontrado');
      if (budget.status !== 'APROVADO_OS_GERADA' && budget.status !== 'ENVIADO_AGUARDANDO_APROVACAO') {
        throw new Error('Orçamento deve estar aprovado para gerar OS');
      }
      
      // Verificar se já existe OS para este orçamento
      const existingOrder = await scoped('work_orders', trx).where('budget_id', budgetId).first();
      if (existingOrder && existingOrder.id !== budgetId && existingOrder.budget_id === budgetId) {
        throw new Error('Já existe uma Ordem de Serviço para este orçamento');
      }

      // Gerar número sequencial da OS
      let orderNumber: number | undefined;
      try {
        const seqRes = await trx.raw("SELECT nextval('order_number_seq') AS nextval");
        if (seqRes && seqRes.rows && seqRes.rows[0]) {
          const rawVal = seqRes.rows[0]?.nextval ?? seqRes.rows[0]?.[Object.keys(seqRes.rows[0])[0]];
          orderNumber = parseInt(rawVal);
        }
      } catch (e) {
        // raw query failed or not supported
      }

      if (!orderNumber || isNaN(orderNumber)) {
        // Número da OS continua global até os contadores por empresa (2d).
        const query = trx('work_orders');
        if (typeof (query as any).max === 'function') {
          const [{ max }] = await (query as any).max('number as max');
          if (max !== undefined && max !== null && !isNaN(Number(max))) {
            orderNumber = Number(max) + 1;
          }
        }
      }

      if (!orderNumber || isNaN(orderNumber)) {
        throw new Error("Não foi possível obter o número da OS da sequence 'order_number_seq'");
      }

      // Calcular due_date: usa override se fornecido, senão calcula pela condição de pagamento
      let dueDate: Date | null = null;
      if (overrideDueDate) {
        const parsed = new Date(overrideDueDate);
        if (!isNaN(parsed.getTime())) {
          dueDate = parsed;
        }
      }
      if (!dueDate) {
        dueDate = ordersService._calculateDueDate(budget.payment_condition);
      }

      const [order] = await trx('work_orders').insert(withCompany({
        budget_id: budgetId,
        number: orderNumber,
        status: 'AGUARDANDO_COMPRA',
        due_date: dueDate
      })).returning('*');

      await scoped('budgets', trx).where('id', budgetId).update({ status: 'APROVADO_OS_GERADA' });

      // Create empty purchase list
      await trx('purchase_lists').insert(withCompany({
        order_id: order.id
      }));

      const budgetNum = budget.number ? `#${String(budget.number).padStart(4, '0')}` : `#${budgetId.substring(0, 8)}`;
      await notificationsService.createNotification({
        title: 'Orçamento Aprovado',
        message: `Orçamento ${budgetNum} foi aprovado! OS #${orderNumber} gerada.`,
        type: 'INFO',
        link: `/budgets/${budgetId}`
      }).catch(() => {});

      return order;
    });
  },

  /** Calcula a data de vencimento baseada na condição de pagamento do orçamento */
  _calculateDueDate(paymentCondition: string | null): Date | null {
    if (!paymentCondition) return null;
    const cond = paymentCondition.toLowerCase();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (cond.includes('vista') || cond.includes('avista') || cond.includes('à vista')) {
      return today;
    }
    if (cond.includes('60')) {
      const d = new Date(today);
      d.setDate(d.getDate() + 60);
      return d;
    }
    if (cond.includes('30')) {
      const d = new Date(today);
      d.setDate(d.getDate() + 30);
      return d;
    }
    // "50/50", "A Combinar", outros → null (definido na finalização)
    return null;
  },

  async updateOrderStatus(orderId: string, status: string, userId?: string) {
    const validated = UpdateOrderStatusSchema.parse({ status });
    
    return await db.transaction(async (trx) => {
      const order = await scoped('work_orders', trx).where('id', orderId).first();
      if (!order) throw new Error('OS não encontrada');

      // ANTI-008: Não pode ir para PRONTO_PARA_INSTALACAO ou posterior se não houver compras finalizadas
      if (['PRONTO_PARA_INSTALACAO', 'EM_INSTALACAO', 'CONCLUIDO_AGUARDANDO_PAGAMENTO', 'FINALIZADO'].includes(validated.status)) {
        const pList = await scoped('purchase_lists', trx).where('order_id', orderId).first();
        if (!pList || !pList.purchased_at) {
          throw new Error('ANTI-008: Não é possível avançar a OS sem concluir a lista de compras.');
        }
      }

      const [updated] = await scoped('work_orders', trx).where('id', orderId).update({
        status: validated.status,
        updated_at: new Date()
      }).returning('*');

      await trx('order_events').insert(withCompany({
        order_id: orderId,
        status_from: order.status,
        status_to: validated.status,
        user_id: userId || null
      }));

      if (validated.status === 'PRONTO_PARA_INSTALACAO') {
        const osNum = updated.number ? `#${String(updated.number).padStart(4, '0')}` : `#${orderId.substring(0, 8)}`;
        await notificationsService.createNotification({
          title: 'OS Pronta para Instalação',
          message: `OS ${osNum} está pronta para instalar!`,
          type: 'ACTION',
          link: '/schedule'
        }).catch(() => {});
      }

      return updated;
    });
  },

  async getPurchaseList(orderId: string) {
    const pList = await scoped('purchase_lists').where('order_id', orderId).first();
    if (!pList) throw new Error('Lista de compras não encontrada para esta OS');

    const items = await scoped('purchase_items').where('list_id', pList.id).orderBy('is_glass', 'desc');

    // Enrich with order info
    const order = await scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .where('work_orders.id', orderId)
      .select('work_orders.number', 'work_orders.status', 'clients.name as client_name')
      .first();

    return { ...pList, items, order_number: order?.number, client_name: order?.client_name, order_status: order?.status };
  },

  async generatePurchaseListFromBudget(orderId: string) {
    return await db.transaction(async (trx) => {
      const order = await scoped('work_orders', trx).where('id', orderId).first();
      if (!order) throw new Error('OS não encontrada');

      let pList = await scoped('purchase_lists', trx).where('order_id', orderId).first();
      if (!pList) {
        [pList] = await trx('purchase_lists').insert(withCompany({ order_id: orderId })).returning('*');
      }

      // Limpar itens antigos se estiver regerando
      await scoped('purchase_items', trx).where('list_id', pList.id).del();

      const budgetItems = await scoped('budget_items', trx).where('budget_id', order.budget_id);

      // Agrupar itens para consolidar (Glass and Accessories)
      const glassMap = new Map();
      const accMap = new Map();

      for (const bItem of budgetItems) {
        if (bItem.item_type === 'VIDRO') {
          // Busca vidro base para pegar categoria e espessura
          const glassDef = await scoped('glass_prices', trx).where('id', bItem.product_id).first();
          if (glassDef) {
            // Agrupa por vidro cadastrado (não só categoria + espessura):
            // Fumê e Incolor 8mm são compras diferentes no fornecedor.
            const key = glassDef.id;
            if (!glassMap.has(key)) {
              glassMap.set(key, {
                product_type: 'VIDRO',
                product_name: `Vidro ${glassDef.name || `${glassDef.category} ${glassDef.thickness_mm}mm`}`,
                quantity: new Decimal(0),
                unit: 'm²',
                is_glass: true,
                glass_thickness: glassDef.thickness_mm,
                glass_category: glassDef.category
              });
            }
            // ANTI-007: Aplicar margem de perda de 10%
            const current = glassMap.get(key);
            current.quantity = current.quantity.plus(new Decimal(bItem.quantity).times('1.10'));
          }
        } else if (bItem.item_type === 'ACESSORIO') {
          const key = bItem.product_id;
          if (!accMap.has(key)) {
            accMap.set(key, {
              product_type: 'ACESSORIO',
              product_name: bItem.description,
              quantity: 0,
              unit: bItem.unit,
              is_glass: false
            });
          }
          const current = accMap.get(key);
          current.quantity += Number(bItem.quantity);
        }
      }

      const inserts = [
        // Arredonda para cima no centésimo de m²: comprar a menos atrasa a obra.
        ...Array.from(glassMap.values()).map((g) => ({
          ...g,
          quantity: g.quantity.toDecimalPlaces(2, Decimal.ROUND_UP).toNumber(),
        })),
        ...Array.from(accMap.values())
      ].map(i => ({ ...i, list_id: pList.id }));

      if (inserts.length > 0) {
        await trx('purchase_items').insert(withCompany(inserts));
      }

      const updatedItems = await scoped('purchase_items', trx).where('list_id', pList.id);
      const orderInfo = await scoped('work_orders', trx)
        .join('budgets', 'work_orders.budget_id', 'budgets.id')
        .join('clients', 'budgets.client_id', 'clients.id')
        .where('work_orders.id', orderId)
        .select('work_orders.number', 'work_orders.status', 'clients.name as client_name')
        .first();

      return {
        ...pList,
        items: updatedItems,
        order_number: orderInfo?.number,
        client_name: orderInfo?.client_name,
        order_status: orderInfo?.status
      };
    });
  },

  async addPurchaseItem(orderId: string, itemData: any) {
    const validated = AddPurchaseItemSchema.parse(itemData);
    const pList = await scoped('purchase_lists').where('order_id', orderId).first();
    if (!pList) throw new Error('Lista não encontrada');

    const [newItem] = await db('purchase_items').insert(withCompany({
      list_id: pList.id,
      ...validated
    })).returning('*');

    return newItem;
  },

  async removePurchaseItem(itemId: string) {
    const apagados = await scoped('purchase_items').where('id', itemId).del();
    if (!apagados) throw new Error('Item da lista não encontrado');
  },

  async updatePurchaseListStatus(orderId: string, action: 'sent' | 'purchased') {
    const pList = await scoped('purchase_lists').where('order_id', orderId).first();
    if (!pList) throw new Error('Lista não encontrada');

    const updateData: any = {};
    if (action === 'sent') updateData.sent_at = new Date();
    if (action === 'purchased') updateData.purchased_at = new Date();

    const [updated] = await scoped('purchase_lists')
      .where('id', pList.id)
      .update(updateData)
      .returning('*');

    // Ao marcar como comprado, avança automaticamente a OS para MATERIAIS_COMPRADOS
    if (action === 'purchased') {
      const order = await scoped('work_orders').where('id', orderId).first();
      if (order && order.status === 'AGUARDANDO_COMPRA') {
        await scoped('work_orders').where('id', orderId).update({
          status: 'MATERIAIS_COMPRADOS',
          updated_at: new Date()
        });
        await db('order_events').insert(withCompany({
          order_id: orderId,
          status_from: 'AGUARDANDO_COMPRA',
          status_to: 'MATERIAIS_COMPRADOS',
          user_id: null
        }));
      }
    }

    return updated;
  },

  async updateOrderDueDate(orderId: string, dueDate: string) {
    const order = await scoped('work_orders').where('id', orderId).first();
    if (!order) throw new Error('OS não encontrada');

    const parsed = new Date(dueDate);
    if (isNaN(parsed.getTime())) {
      throw new Error('Data de vencimento inválida.');
    }

    const [updated] = await scoped('work_orders')
      .where('id', orderId)
      .update({
        due_date:   parsed,
        updated_at: new Date()
      })
      .returning('*');

    // Return enriched order (same shape as getReceivables row)
    const enriched = await scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .leftJoin('payments', 'work_orders.id', 'payments.order_id')
      .where('work_orders.id', orderId)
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
      .first();

    return enriched || updated;
  }
};
