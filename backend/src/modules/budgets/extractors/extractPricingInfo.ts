export interface PricingInfo {
  /** Área total declarada diretamente no texto, em m² (ex.: "120 m²", "120 metros", "120m2"). */
  total_area_m2: number | null;
  /** Preço por metro quadrado declarado no texto (ex.: "550 reais por metro quadrado"). */
  unit_price_m2: number | null;
}

function parseNumber(raw: string): number | null {
  if (!raw) return null;
  const n = parseFloat(raw.replace(',', '.'));
  if (isNaN(n) || n <= 0) return null;
  return n;
}

export function extractPricingInfo(text: string): PricingInfo {
  const result: PricingInfo = { total_area_m2: null, unit_price_m2: null };
  if (!text) return result;

  /* ── Preço por metro quadrado ──────────────────────────────────────────
     Captura padrões como:
       "550 reais por metro quadrado", "550 reais o m²",
       "R$ 550 por m²", "550/m²", "550 reais/m²", "por metro quadrado 550" */
  const unitPricePatterns = [
    /(?:R\$\s*)?(\d{1,6}(?:[.,]\d+)?)\s*(?:reais|R\$)?\s*(?:por|\/|o)\s*(?:metro\s*quadrado|m\s*[²2]|mq)(?![\w])/i,
    /(?:R\$\s*)?(\d{1,6}(?:[.,]\d+)?)\s*reais\s*o\s*(?:metro\s*quadrado|m\s*[²2]|mq)(?![\w])/i,
    /(?:metro\s*quadrado|m\s*[²2]|mq)\s*(?:por|a)\s*(?:R\$\s*)?(\d{1,6}(?:[.,]\d+)?)\b/i,
  ];

  for (const pattern of unitPricePatterns) {
    const match = text.match(pattern);
    if (match) {
      const n = parseNumber(match[1]);
      if (n) {
        result.unit_price_m2 = n;
        break;
      }
    }
  }

  /* ── Área total ─────────────────────────────────────────────────────────
     Captura um único valor de área quando há unidade de m² explícita ou
     quando a frase indica uma área total. Cobre:
       "120 m²", "120m2", "120 metros quadrados", "120 m" (box/sacada)
     Não captura dimensões "L x H" (cuidadas pelo extractMeasuresInfo). */
  const areaPatterns = [
    /(\d{1,4}(?:[.,]\d+)?)\s*(?:metros?\s*quadrados?|m\s*[²2]|mq)(?![\w])/i,
    /(\d{1,4}(?:[.,]\d+)?)\s*m\b(?=\s*(?:por|a|de|\/|,|\d|$))/i,
  ];

  for (const pattern of areaPatterns) {
    const match = text.match(pattern);
    if (match) {
      const n = parseNumber(match[1]);
      if (n) {
        result.total_area_m2 = n;
        break;
      }
    }
  }

  return result;
}
