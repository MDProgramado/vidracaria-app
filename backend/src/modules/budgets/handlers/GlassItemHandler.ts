import { scoped } from "../../../shared/companyScope";
import Decimal from "decimal.js";
import { HandlerContext, CalculatedBudgetItem, ItemHandler } from "./types";

function buildDescription(glass: any, parsed: any, m2: number): string {
  // O nome do vidro já traz categoria, cor e espessura (ex.: "Temperado Fumê 8mm").
  const thickness = glass?.thickness_mm ? `${glass.thickness_mm}mm` : (parsed.subtype ? ` (${parsed.subtype})` : '');
  const label = glass?.name || `${glass?.category || parsed.glass_name || parsed.product_type || 'Vidro'}${thickness ? ' ' + thickness : ''}`;
  const pieces = Number(parsed.pieces) || 1;
  if (parsed.width_cm && parsed.height_cm) {
    return `${label} - ${parsed.width_cm}x${parsed.height_cm}cm${pieces > 1 ? ` (${pieces} peças)` : ''}`;
  }
  return `${label} - ${m2} m²`;
}

export class GlassItemHandler implements ItemHandler {
  public async process(_item: any, context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, m2, sortOrder, suggestedPrices } = context;

    if (m2 <= 0) {
      return null;
    }

    // Preço declarado pelo usuário no texto (ex.: "550 reais por metro quadrado").
    // Tem prioridade máxima sobre a tabela e sobre a IA.
    const userPrice = Number(parsed.unit_price_m2) || 0;

    let glass = null;
    if (parsed.glass_type_id) {
      glass = await scoped('glass_prices').where('id', parsed.glass_type_id).first();
    }
    const dbPrice = Number(glass?.sell_price_per_m2) || Number(glass?.sell_price) || 0;

    // PRIORIDADE 1 — preço informado pelo usuário
    if (userPrice > 0) {
      const price = new Decimal(userPrice);
      const itemTotal = price.mul(m2);
      return {
        item_type: 'VIDRO',
        product_id: parsed.glass_type_id || null,
        description: buildDescription(glass, parsed, m2),
        quantity: m2,
        unit: 'm²',
        unit_price: price.toNumber(),
        total_price: itemTotal.toNumber(),
        is_custom: true,
        sort_order: sortOrder,
        ai_suggested: false,
      };
    }

    // Sem vidro resolvido e sem preço declarado → não é possível criar o item.
    if (!glass || !parsed.glass_type_id) {
      return null;
    }

    // PRIORIDADE 2 — preço cadastrado no banco. Só é usado se > 0.
    if (dbPrice > 0) {
      const price = new Decimal(dbPrice);
      const itemTotal = price.mul(m2);
      return {
        item_type: 'VIDRO',
        product_id: glass.id,
        description: buildDescription(glass, parsed, m2),
        quantity: m2,
        unit: 'm²',
        unit_price: price.toNumber(),
        total_price: itemTotal.toNumber(),
        is_custom: false,
        sort_order: sortOrder,
      };
    }

    // PRIORIDADE 3 — preço sugerido pela IA (tabela sem valor cadastrado).
    const suggested = suggestedPrices?.vidro_price_per_m2;
    if (!suggested || Number(suggested) <= 0) {
      throw new Error(`[ANTI-001] Preço não configurado ou vidro não encontrado para ID: ${parsed.glass_type_id}`);
    }
    const suggestedPrice = new Decimal(Number(suggested));
    const itemTotal = suggestedPrice.mul(m2);
    return {
      item_type: 'VIDRO',
      product_id: parsed.glass_type_id,
      description: buildDescription(glass, parsed, m2),
      quantity: m2,
      unit: 'm²',
      unit_price: suggestedPrice.toNumber(),
      total_price: itemTotal.toNumber(),
      is_custom: false,
      sort_order: sortOrder,
      ai_suggested: true,
      confidence: suggestedPrices?.confidence || 'medium',
      ai_confidence: suggestedPrices?.confidence || 'medium',
      ai_log_id: suggestedPrices?.log_id || null,
    };
  }
}
