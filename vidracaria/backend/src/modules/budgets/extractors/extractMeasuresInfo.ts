export interface MeasuresInfo {
  width: number;
  height: number;
}

/**
 * Detecta uma medida única declarada em METROS no texto sem separador "x"/"por".
 * Ex.: "janela 1,5m", "box 2m", "porta 1.20m".
 * @param text Texto bruto.
 * @returns Valor em metros, ou null se não houver medida única em metros.
 */
export function extractSingleMeasureM(text: string): number | null {
  if (!text) return null;
  const regex = /(\d{1,3}[,.]?\d*)\s*m\b(?!(?:etro|2|²))/i;
  const match = text.match(regex);
  if (!match) return null;
  const n = parseFloat(match[1].replace(',', '.'));
  if (Number.isNaN(n) || n <= 0) return null;
  return n;
}

export function extractMeasuresInfo(text: string): MeasuresInfo | null {
  if (!text) return null;
  
  const patterns = [
    /(-?\d+[,.]?\d*)\s*(?:cm|m)?\s*x\s*(-?\d+[,.]?\d*)\s*(?:cm|m)?/i,
    /(-?\d+[,.]?\d*)\s*(?:cm|m)?\s*por\s*(-?\d+[,.]?\d*)\s*(?:cm|m)?/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      let width = parseFloat(match[1].replace(',', '.'));
      let height = parseFloat(match[2].replace(',', '.'));
      
      if (width <= 0 || height <= 0) {
        return null;
      }

      if (width < 10) width *= 100;
      if (height < 10) height *= 100;
      
      return { 
        width: Math.round(width * 10) / 10, 
        height: Math.round(height * 10) / 10 
      };
    }
  }
  return null;
}
