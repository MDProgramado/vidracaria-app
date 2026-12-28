import { scoped } from "../../../shared/companyScope";
import Decimal from "decimal.js";
import { HandlerContext, CalculatedBudgetItem, ItemHandler } from "./types";

/** Unidades vendidas por peça inteira: a quantidade é arredondada para cima. */
const WHOLE_UNITS = new Set(['un', 'und', 'unid', 'unidade', 'pc', 'peca', 'peça', 'kit', 'par', 'cartucho']);

/**
 * Quantidade do acessório conforme a fórmula do template
 * (TABELA DE TEMPLATES, seção 1.2):
 * - FIXO: quantidade_valor (por peça)
 * - METRO_LINEAR: (L + H) x quantidade_valor (por peça)
 * - METRO_QUADRADO: (L x H) x quantidade_valor
 * - POR_FOLHA: número de folhas x quantidade_valor (por peça)
 */
export function accessoryQuantity(tItem: any, context: HandlerContext, unit: string): number {
  const value = Number(tItem.quantity_value) || 0;
  const pieces = context.pieces || 1;

  let qty: Decimal;
  if (tItem.quantity_type === 'METRO_QUADRADO') qty = new Decimal(context.m2).mul(value);
  else if (tItem.quantity_type === 'METRO_LINEAR') qty = new Decimal(context.sumSidesM).mul(value).mul(pieces);
  else if (tItem.quantity_type === 'POR_FOLHA') qty = new Decimal(context.folhas || 1).mul(value).mul(pieces);
  else qty = new Decimal(value).mul(pieces);

  if (WHOLE_UNITS.has(String(unit || '').trim().toLowerCase())) {
    return qty.toDecimalPlaces(6).ceil().toNumber();
  }
  return qty.toDecimalPlaces(2, Decimal.ROUND_UP).toNumber();
}

export class AccessoryItemHandler implements ItemHandler {
  public async process(tItem: any, context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, sortOrder, suggestedPrices } = context;

    const acc = await scoped('accessories').where('id', tItem.product_id).first();
    const itemName = acc?.name || tItem.product_name || 'Acessório do Modelo';
    const unit = acc?.unit || 'un';
    const qty = accessoryQuantity(tItem, context, unit);

    // Prioridade: preço cadastrado no banco.
    if (acc && Number(acc.sell_price) > 0) {
      const unitPrice = new Decimal(acc.sell_price);
      const itemTotal = unitPrice.mul(qty);
      return {
        item_type: tItem.item_type,
        product_id: tItem.product_id,
        description: acc.name,
        quantity: qty,
        unit,
        unit_price: unitPrice.toNumber(),
        total_price: itemTotal.toDecimalPlaces(2).toNumber(),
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
        total_price: itemTotal.toDecimalPlaces(2).toNumber(),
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
