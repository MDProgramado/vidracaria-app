import { scoped } from "../../../shared/companyScope";
import Decimal from "decimal.js";
import { HandlerContext, CalculatedBudgetItem, ItemHandler } from "./types";

/**
 * Quantidade e unidade da mão de obra conforme o tipo de cobrança.
 * A tabela labor_prices guarda o tipo em `charge_type`
 * (POR_M2 | POR_METRO_LINEAR | POR_UNIDADE | VALOR_FIXO).
 * Antes o código lia `billing_type`, coluna que não existe, e toda mão de obra
 * saía como valor fixo de 1 unidade.
 */
export function laborQuantity(chargeType: string | null | undefined, context: HandlerContext): { qty: number; unit: string } {
  const pieces = context.pieces || 1;
  switch (chargeType) {
    case 'POR_M2':
      return { qty: context.m2, unit: 'm²' };
    case 'POR_METRO_LINEAR':
      // Guarda-corpo e divisória: cobrança pela largura (L) — TABELA DE TEMPLATES TP-011/TP-013.
      return { qty: new Decimal(context.widthM || 0).mul(pieces).toNumber(), unit: 'm' };
    case 'POR_UNIDADE':
      return { qty: pieces, unit: 'un' };
    default:
      return { qty: pieces, unit: 'fixo' };
  }
}

export class LaborItemHandler implements ItemHandler {
  public async process(tItem: any, context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, sortOrder, suggestedPrices } = context;

    if (!parsed.include_labor && !parsed.template_matched) {
      return null;
    }

    const labor = await scoped('labor_prices').where('id', tItem.product_id).first();
    const serviceName = labor?.service_name || labor?.name || tItem.product_name || 'Mão de Obra';
    const chargeType = labor?.charge_type || labor?.billing_type || null;

    if (!labor || !(Number(labor.base_price) > 0)) {
      // Fallback: preço sugerido pela IA (valor total do serviço).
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
    const { qty, unit } = laborQuantity(chargeType, context);
    const itemTotal = unitPrice.mul(qty);

    return {
      item_type: tItem.item_type,
      product_id: tItem.product_id,
      description: serviceName,
      quantity: qty,
      unit,
      unit_price: unitPrice.toNumber(),
      total_price: itemTotal.toDecimalPlaces(2).toNumber(),
      is_custom: false,
      sort_order: sortOrder
    };
  }
}
