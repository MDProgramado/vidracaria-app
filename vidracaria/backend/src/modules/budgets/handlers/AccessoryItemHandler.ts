import db from "../../../config/database";
import Decimal from "decimal.js";
import { HandlerContext, CalculatedBudgetItem, ItemHandler } from "./types";

export class AccessoryItemHandler implements ItemHandler {
  public async process(tItem: any, context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, m2, linear, sortOrder } = context;

    let qty = 1;
    if (tItem.quantity_type === 'METRO_QUADRADO') qty = m2 * tItem.quantity_value;
    else if (tItem.quantity_type === 'METRO_LINEAR') qty = linear * tItem.quantity_value;
    else if (tItem.quantity_type === 'POR_FOLHA') qty = (parsed.width_cm ? 2 : 1) * tItem.quantity_value;
    else if (tItem.quantity_type === 'FIXO') qty = tItem.quantity_value;

    const acc = await db('accessories').where('id', tItem.product_id).first();
    if (!acc || !(acc.sell_price > 0)) {
      if (tItem.is_required) {
        throw new Error(`[ANTI-001/002] Preço não configurado ou acessório obrigatório não encontrado para ID: ${tItem.product_id}`);
      }
      parsed.warnings.push(`Acessório não encontrado ou sem preço para ID: ${tItem.product_id}`);
      return null;
    }

    const unitPrice = new Decimal(acc.sell_price);
    const itemTotal = unitPrice.mul(qty);

    return {
      item_type: tItem.item_type,
      product_id: tItem.product_id,
      description: acc.name,
      quantity: qty,
      unit: acc.unit,
      unit_price: unitPrice.toNumber(),
      total_price: itemTotal.toNumber(),
      is_custom: false,
      sort_order: sortOrder
    };
  }
}
