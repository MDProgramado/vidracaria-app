import db from "../../config/database";
import { parseBudgetText } from "./parser";
import { Calculator } from "./calculator";
import Decimal from "decimal.js";
import { UpdateBudgetDTO, UpdateBudgetStatusDTO } from "./budgets.schema";
import { serializeDecimal } from "../../shared/serializeDecimal";
import { GlassItemHandler } from "./handlers/GlassItemHandler";
import { AccessoryItemHandler } from "./handlers/AccessoryItemHandler";
import { LaborItemHandler } from "./handlers/LaborItemHandler";
import { ItemHandler, HandlerContext, CalculatedBudgetItem } from "./handlers/types";

export class BudgetService {
  private handlers: Record<string, ItemHandler> = {
    VIDRO: new GlassItemHandler(),
    ACESSORIO: new AccessoryItemHandler(),
    MAO_DE_OBRA: new LaborItemHandler(),
  };

  private async fetchParameters(): Promise<Record<string, any>> {
    const paramsRows = await db('system_parameters').select('key', 'value');
    const parameters: Record<string, any> = {};
    for (const p of paramsRows) {
      parameters[p.key] = p.value;
    }
    return parameters;
  }

  private calculateDimensions(parsed: any, calculator: Calculator) {
    const hasDimensions = Boolean(parsed.width_cm && parsed.height_cm);
    const m2 = hasDimensions ? calculator.calculateM2(parsed.width_cm, parsed.height_cm) : 0;
    const linear = hasDimensions ? calculator.calculateLinearMeter(parsed.width_cm, parsed.height_cm) : 0;
    return { m2, linear };
  }

  private async calculateGlassItem(context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, m2 } = context;
    if (parsed.template_id && parsed.glass_type_id && m2 > 0) {
      return this.handlers.VIDRO.process(null, context);
    }
    return null;
  }

  private async processTemplateItems(templateId: string, context: HandlerContext, budgetItems: CalculatedBudgetItem[]): Promise<Decimal> {
    let subtotal = new Decimal(0);
    const templateItems = await db('template_items').where('template_id', templateId);

    for (const tItem of templateItems) {
      if (tItem.item_type === 'VIDRO') continue;
      const handler = this.handlers[tItem.item_type];
      if (handler) {
        const item = await handler.process(tItem, context);
        if (item) {
          budgetItems.push(item);
          subtotal = subtotal.add(item.total_price);
          context.sortOrder++;
        }
      }
    }
    return subtotal;
  }

  private async saveBudgetTransaction(data: {
    client_id: string;
    subtotalNum: number;
    parsed: any;
    budgetItems: CalculatedBudgetItem[];
    defaultValidity: number;
  }) {
    let savedBudget = null;
    await db.transaction(async (trx) => {
      const seqRes = await trx.raw("SELECT nextval('budget_number_seq') AS nextval");
      const rawVal = seqRes.rows[0]?.nextval || seqRes.rows[0]?.[Object.keys(seqRes.rows[0])[0]];
      const budgetNumber = parseInt(rawVal);
      if (isNaN(budgetNumber)) {
        throw new Error("Não foi possível obter o número do orçamento da sequence 'budget_number_seq'");
      }
      
      const [budgetId] = await trx('budgets').insert({
        client_id: data.client_id,
        number: budgetNumber,
        status: 'EM_ELABORACAO',
        validity_days: data.defaultValidity,
        payment_condition: 'A Combinar',
        subtotal: data.subtotalNum,
        total: data.subtotalNum,
        obs: data.parsed.warnings.length > 0 ? `Avisos do Assistente:\n- ${data.parsed.warnings.join('\n- ')}` : '',
      }).returning('id');

      const itemsToInsert = data.budgetItems.map(item => ({
        ...item,
        budget_id: budgetId.id || budgetId
      }));

      if (itemsToInsert.length > 0) {
        await trx('budget_items').insert(itemsToInsert);
      }
      
      savedBudget = await trx('budgets').where('id', budgetId.id || budgetId).first();
    });
    return savedBudget;
  }

  public async parseAndCreate(client_id: string, text: string) {
    const parsed = await parseBudgetText(text);
    const parameters = await this.fetchParameters();

    const calculator = new Calculator({
      ARREDONDAMENTO_CM: parameters.rounding_cm || 0.5,
      ARREDONDAMENTO_M2_CASAS: parameters.rounding_m2_decimals || 2,
      ARREDONDAMENTO_M2_TIPO: parameters.rounding_m2_type || 'ceil'
    });

    const { m2, linear } = this.calculateDimensions(parsed, calculator);
    const context: HandlerContext = { parsed, m2, linear, text, sortOrder: 0 };
    const budgetItems: CalculatedBudgetItem[] = [];
    let subtotal = new Decimal(0);

    const glassItem = await this.calculateGlassItem(context);
    if (glassItem) {
      budgetItems.push(glassItem);
      subtotal = subtotal.add(glassItem.total_price);
      context.sortOrder++;
    }

    if (parsed.template_id) {
      const itemsSubtotal = await this.processTemplateItems(parsed.template_id, context, budgetItems);
      subtotal = subtotal.add(itemsSubtotal);
    }

    const subtotalNum = subtotal.toNumber();
    const defaultValidity = parameters.default_budget_validity_days || 7;

    const savedBudget = await this.saveBudgetTransaction({
      client_id,
      subtotalNum,
      parsed,
      budgetItems,
      defaultValidity
    });

    return serializeDecimal({
      parsed,
      calculated: {
        m2,
        linear,
        subtotal: subtotalNum
      },
      budget: savedBudget,
      items: budgetItems
    });
  }

  public async getBudget(id: string) {
    const budget = await db('budgets').where('id', id).first();
    if (!budget) return null;
    const items = await db('budget_items').where('budget_id', id).orderBy('sort_order', 'asc');
    const client = await db('clients').where('id', budget.client_id).first();
    
    return serializeDecimal({ ...budget, items, client });
  }

  public async listBudgets(clientId?: string, limit?: number) {
    const query = db('budgets')
      .join('clients', 'budgets.client_id', 'clients.id')
      .select('budgets.*', 'clients.name as client_name')
      .orderBy('budgets.created_at', 'desc');
    if (clientId) query.where('budgets.client_id', clientId);
    if (limit) query.limit(limit);
    return serializeDecimal(await query);
  }

  public async updateBudget(id: string, data: UpdateBudgetDTO) {
    return await db.transaction(async (trx) => {
      const budget = await trx('budgets').where('id', id).first();
      if (!budget) throw new Error("Orçamento não encontrado");
      if (budget.status !== 'EM_ELABORACAO') {
        throw new Error("Apenas orçamentos em elaboração podem ser editados (ANTI-004)");
      }

      let subtotal = new Decimal(0);
      
      // Update Items
      if (data.items) {
        await trx('budget_items').where('budget_id', id).del();
        const itemsToInsert = data.items.map((item, index) => {
          const qty = new Decimal(item.quantity);
          const price = new Decimal(item.unit_price);
          const total = qty.mul(price);
          subtotal = subtotal.add(total);
          
          return {
            budget_id: id,
            item_type: item.item_type,
            product_id: item.product_id,
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unit_price: item.unit_price,
            total_price: total.toNumber(),
            is_custom: item.is_custom,
            sort_order: index
          };
        });
        if (itemsToInsert.length > 0) {
          await trx('budget_items').insert(itemsToInsert);
        }
      } else {
        // calculate subtotal from existing items
        const existingItems = await trx('budget_items').where('budget_id', id);
        for (const item of existingItems) {
          subtotal = subtotal.add(new Decimal(item.total_price));
        }
      }

      // Calculate Total
      const calc = new Calculator();
      const finalTotal = calc.applyDiscount(
        subtotal.toNumber(), 
        data.discount_type || budget.discount_type, 
        data.discount_value !== undefined ? data.discount_value : budget.discount_value
      );

      await trx('budgets').where('id', id).update({
        discount_type: data.discount_type !== undefined ? data.discount_type : budget.discount_type,
        discount_value: data.discount_value !== undefined ? data.discount_value : budget.discount_value,
        obs: data.obs !== undefined ? data.obs : budget.obs,
        subtotal: subtotal.toNumber(),
        total: finalTotal,
        updated_at: new Date()
      });

      const updated = await trx('budgets').where('id', id).first();
      const updatedItems = await trx('budget_items').where('budget_id', id).orderBy('sort_order', 'asc');
      return serializeDecimal({ ...updated, items: updatedItems });
    });
  }

  public async updateStatus(id: string, data: UpdateBudgetStatusDTO) {
    const result = await db('budgets').where('id', id).update({
      status: data.status,
      updated_at: new Date()
    }).returning('*');
    return serializeDecimal(result[0]);
  }
}

export const budgetService = new BudgetService();
