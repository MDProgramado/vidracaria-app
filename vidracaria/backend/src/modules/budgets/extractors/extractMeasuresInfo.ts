export interface MeasuresInfo {
  width: number;
  height: number;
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
