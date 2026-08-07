import db from '../../config/database';
import { CreateOrderSchema, UpdateOrderStatusSchema, AddPurchaseItemSchema } from './orders.schema';

export const ordersService = {
  async listOrders() {
    return await db('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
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

  async createOrderFromBudget(budgetId: string) {
    return await db.transaction(async (trx) => {
      const budget = await trx('budgets').where('id', budgetId).first();
      if (!budget) throw new Error('Orçamento não encontrado');
      if (budget.status !== 'APROVADO_OS_GERADA' && budget.status !== 'ENVIADO_AGUARDANDO_APROVACAO') {
        throw new Error('Orçamento deve estar aprovado para gerar OS');
      }

      // Generate sequence number with explicit alias and fallback
      const seqRes = await trx.raw("SELECT nextval('order_number_seq') AS nextval");
      const rawVal = seqRes.rows[0]?.nextval || seqRes.rows[0]?.[Object.keys(seqRes.rows[0])[0]];
      const orderNumber = parseInt(rawVal);
      if (isNaN(orderNumber)) {
        throw new Error("Não foi possível obter o número da OS da sequence 'order_number_seq'");
      }

      const [order] = await trx('work_orders').insert({
        budget_id: budgetId,
        number: orderNumber,
        status: 'AGUARDANDO_COMPRA'
      }).returning('*');

      await trx('budgets').where('id', budgetId).update({ status: 'APROVADO_OS_GERADA' });

      // Create empty purchase list
      await trx('purchase_lists').insert({
        order_id: order.id
      });

      return order;
    });
  },

  async updateOrderStatus(orderId: string, status: string, userId?: string) {
    const validated = UpdateOrderStatusSchema.parse({ status });
    
    return await db.transaction(async (trx) => {
      const order = await trx('work_orders').where('id', orderId).first();
      if (!order) throw new Error('OS não encontrada');

      // ANTI-008: Não pode ir para PRONTO_PARA_INSTALACAO ou posterior se não houver compras finalizadas
      if (['PRONTO_PARA_INSTALACAO', 'EM_INSTALACAO', 'CONCLUIDO_AGUARDANDO_PAGAMENTO', 'FINALIZADO'].includes(validated.status)) {
        const pList = await trx('purchase_lists').where('order_id', orderId).first();
        if (!pList || !pList.purchased_at) {
          throw new Error('ANTI-008: Não é possível avançar a OS sem concluir a lista de compras.');
        }
      }

      const [updated] = await trx('work_orders').where('id', orderId).update({
        status: validated.status,
        updated_at: new Date()
      }).returning('*');

      await trx('order_events').insert({
        order_id: orderId,
        status_from: order.status,
        status_to: validated.status,
        user_id: userId || null
      });

      return updated;
    });
  },

  async getPurchaseList(orderId: string) {
    const pList = await db('purchase_lists').where('order_id', orderId).first();
    if (!pList) throw new Error('Lista de compras não encontrada para esta OS');

    const items = await db('purchase_items').where('list_id', pList.id);
    return { ...pList, items };
  },

  async generatePurchaseListFromBudget(orderId: string) {
    return await db.transaction(async (trx) => {
      const order = await trx('work_orders').where('id', orderId).first();
      if (!order) throw new Error('OS não encontrada');

      let pList = await trx('purchase_lists').where('order_id', orderId).first();
      if (!pList) {
        [pList] = await trx('purchase_lists').insert({ order_id: orderId }).returning('*');
      }

      // Limpar itens antigos se estiver regerando
      await trx('purchase_items').where('list_id', pList.id).del();

      const budgetItems = await trx('budget_items').where('budget_id', order.budget_id);

      // Agrupar itens para consolidar (Glass and Accessories)
      const glassMap = new Map();
      const accMap = new Map();

      for (const bItem of budgetItems) {
        if (bItem.item_type === 'VIDRO') {
          // Busca vidro base para pegar categoria e espessura
          const glassDef = await trx('glass_prices').where('id', bItem.product_id).first();
          if (glassDef) {
            const key = `${glassDef.category}_${glassDef.thickness_mm}`;
            if (!glassMap.has(key)) {
              glassMap.set(key, { 
                product_type: 'VIDRO',
                product_name: `Vidro ${glassDef.category} ${glassDef.thickness_mm}mm`,
                quantity: 0,
                unit: 'm²',
                is_glass: true,
                glass_thickness: glassDef.thickness_mm,
                glass_category: glassDef.category
              });
            }
            // ANTI-007: Aplicar margem de perda de 10%
            const current = glassMap.get(key);
            current.quantity += (Number(bItem.quantity) * 1.10);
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
        ...Array.from(glassMap.values()),
        ...Array.from(accMap.values())
      ].map(i => ({ ...i, list_id: pList.id }));

      if (inserts.length > 0) {
        await trx('purchase_items').insert(inserts);
      }

      const updatedItems = await trx('purchase_items').where('list_id', pList.id);
      return { ...pList, items: updatedItems };
    });
  },

  async addPurchaseItem(orderId: string, itemData: any) {
    const validated = AddPurchaseItemSchema.parse(itemData);
    const pList = await db('purchase_lists').where('order_id', orderId).first();
    if (!pList) throw new Error('Lista não encontrada');

    const [newItem] = await db('purchase_items').insert({
      list_id: pList.id,
      ...validated
    }).returning('*');

    return newItem;
  },

  async removePurchaseItem(itemId: string) {
    await db('purchase_items').where('id', itemId).del();
  },

  async updatePurchaseListStatus(orderId: string, action: 'sent' | 'purchased') {
    const pList = await db('purchase_lists').where('order_id', orderId).first();
    if (!pList) throw new Error('Lista não encontrada');

    const updateData: any = {};
    if (action === 'sent') updateData.sent_at = new Date();
    if (action === 'purchased') updateData.purchased_at = new Date();

    const [updated] = await db('purchase_lists')
      .where('id', pList.id)
      .update(updateData)
      .returning('*');

    return updated;
  }
};
