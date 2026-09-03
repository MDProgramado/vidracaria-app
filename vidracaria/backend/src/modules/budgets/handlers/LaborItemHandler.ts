import db from "../../../config/database";
import Decimal from "decimal.js";
import { HandlerContext, CalculatedBudgetItem, ItemHandler } from "./types";

export class LaborItemHandler implements ItemHandler {
  public async process(tItem: any, context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, m2, linear, sortOrder, suggestedPrices } = context;

    if (!parsed.include_labor && !parsed.template_matched) {
      return null;
    }

    const labor = await db('labor_prices').where('id', tItem.product_id).first();
    const serviceName = labor?.service_name || labor?.name || tItem.product_name || 'Mão de Obra';

    if (!labor || !(labor.base_price > 0)) {
      // Fallback: preço sugerido pela IA.
      const suggested = suggestedPrices?.labor_price;
      if (suggested && suggested > 0) {
        const suggestedPrice = new Decimal(suggested);
        const unit = 'fixo';
        const qty = 1;
        const itemTotal = suggestedPrice.mul(qty);
        return {
          item_type: tItem.item_type,
          product_id: tItem.product_id,
          description: serviceName,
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
        throw new Error(`Preço não configurado ou mão de obra obrigatória não encontrada: ${serviceName}`);
      }
      parsed.warnings.push(`Mão de obra não encontrada ou sem preço cadastrado: ${serviceName}`);
      return null;
    }

    const unitPrice = new Decimal(labor.base_price);
    const description = labor.service_name || labor.name;
    const unit = labor.billing_type === 'POR_M2' ? 'm²' : labor.billing_type === 'POR_M_LINEAR' ? 'm' : 'fixo';

    let qty = 1;
    if (labor.billing_type === 'POR_M2') qty = m2;
    else if (labor.billing_type === 'POR_M_LINEAR') qty = linear;

    const itemTotal = unitPrice.mul(qty);

    return {
      item_type: tItem.item_type,
      product_id: tItem.product_id,
      description,
      quantity: qty,
      unit,
      unit_price: unitPrice.toNumber(),
      total_price: itemTotal.toNumber(),
      is_custom: false,
      sort_order: sortOrder
    };
  }
}
