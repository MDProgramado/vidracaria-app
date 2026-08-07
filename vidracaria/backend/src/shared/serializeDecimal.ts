/**
 * Helper para converter campos numéricos/decimais retornados pelo SQLite/Knex (que vêm como string)
 * em valores do tipo Number nativo do JavaScript.
 */
export function serializeDecimal<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (Array.isArray(data)) {
    return data.map(item => serializeDecimal(item)) as unknown as T;
  }
  if (typeof data === 'object') {
    const result: any = {};
    for (const key of Object.keys(data as Record<string, any>)) {
      const val = (data as any)[key];
      if (
        typeof val === 'string' &&
        val.trim() !== '' &&
        !isNaN(Number(val)) &&
        [
          'subtotal', 'total', 'discount_value', 'quantity', 'unit_price', 'total_price',
          'base_price', 'cost_price', 'sell_price', 'variance_pct', 'original_width',
          'original_height', 'real_width', 'real_height', 'balance', 'total_paid', 'amount',
          'quantity_value', 'thickness_mm'
        ].includes(key)
      ) {
        result[key] = Number(val);
      } else if (typeof val === 'object' && val !== null) {
        result[key] = serializeDecimal(val);
      } else {
        result[key] = val;
      }
    }
    return result as T;
  }
  return data;
}
