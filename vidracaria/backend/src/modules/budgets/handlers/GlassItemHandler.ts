import db from "../../../config/database";
import Decimal from "decimal.js";
import { HandlerContext, CalculatedBudgetItem, ItemHandler } from "./types";

export class GlassItemHandler implements ItemHandler {
  public async process(_item: any, context: HandlerContext): Promise<CalculatedBudgetItem | null> {
    const { parsed, m2, sortOrder } = context;

    if (!parsed.glass_type_id || m2 <= 0) {
      return null;
    }

    const glass = await db('glass_prices').where('id', parsed.glass_type_id).first();
    const glassPrice = glass?.sell_price_per_m2 || glass?.sell_price || 0;

    if (!glass || glassPrice <= 0) {
      throw new Error(`[ANTI-001] Preço não configurado ou vidro não encontrado para ID: ${parsed.glass_type_id}`);
    }

    const price = new Decimal(glassPrice);
    const itemTotal = price.mul(m2);

    return {
      item_type: 'VIDRO',
      product_id: glass.id,
      description: `${glass.category} ${glass.thickness_mm}mm - ${parsed.width_cm}x${parsed.height_cm}cm`,
      quantity: m2,
      unit: 'm²',
      unit_price: price.toNumber(),
      total_price: itemTotal.toNumber(),
      is_custom: false,
      sort_order: sortOrder
    };
  }
}
