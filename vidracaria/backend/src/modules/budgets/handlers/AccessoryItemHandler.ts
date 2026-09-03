import db from "../../../config/database";
import Decimal from "decimal.js";
import { HandlerContext, CalculatedBudgetItem, ItemHandler } from "./types";

export class AccessoryItemHandler implements ItemHandler {
  public async process(tItem: any, context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, m2, linear, sortOrder, suggestedPrices } = context;

    let qty = 1;
    if (tItem.quantity_type === 'METRO_QUADRADO') qty = m2 * tItem.quantity_value;
    else if (tItem.quantity_type === 'METRO_LINEAR') qty = linear * tItem.quantity_value;
    else if (tItem.quantity_type === 'POR_FOLHA') qty = (parsed.width_cm ? 2 : 1) * tItem.quantity_value;
    else if (tItem.quantity_type === 'FIXO') qty = tItem.quantity_value;

    const acc = await db('accessories').where('id', tItem.product_id).first();
    const itemName = acc?.name || tItem.product_name || 'Acessório do Modelo';
    const unit = acc?.unit || 'un';

    // Prioridade: preço cadastrado no banco.
    if (acc && acc.sell_price > 0) {
      const unitPrice = new Decimal(acc.sell_price);
      const itemTotal = unitPrice.mul(qty);
      return {
        item_type: tItem.item_type,
        product_id: tItem.product_id,
        description: acc.name,
        quantity: qty,
        unit,
        unit_price: unitPrice.toNumber(),
        total_price: itemTotal.toNumber(),
        is_custom: false,
        sort_order: sortOrder
      };
    }

    // Fallback: preço sugerido pela IA.
    const suggested = suggestedPrices?.accessory_prices?.[itemName];
    if (suggested && suggested > 0) {
      const suggestedPrice = new Decimal(suggested);
      const itemTotal = suggestedPrice.mul(qty);
      return {
        item_type: tItem.item_type,
        product_id: tItem.product_id,
        description: itemName,
        quantity: qty,
        unit,
        unit_price: suggestedPrice.toNumber(),
        total_price: itemTotal.toNumber(),
        is_custom: false,
        sort_order: sortOrder,
        ai_suggested: true,
        confidence: suggestedPrices?.confidence || 'medium',
        ai_confidence: suggestedPrices?.confidence || 'medium',
        ai_log_id: suggestedPrices?.log_id || null
      };
    }

    if (tItem.is_required) {
      throw new Error(`Preço não configurado ou acessório obrigatório não encontrado: ${itemName}`);
    }

    parsed.warnings.push(`Acessório não encontrado ou sem preço cadastrado: ${itemName}`);
    return null;
  }
}
