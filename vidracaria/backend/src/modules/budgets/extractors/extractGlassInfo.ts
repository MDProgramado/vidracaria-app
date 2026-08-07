export interface GlassInfo {
  category: string | null;
  thickness: number | null;
}

export function extractGlassInfo(text: string): GlassInfo | null {
  if (!text) return null;
  const normalized = text.toLowerCase();
  let category: string | null = null;
  
  if (/temperado/.test(normalized)) category = 'Temperado';
  else if (/laminado/.test(normalized)) category = 'Laminado';
  else if (/duplo|insulado/.test(normalized)) category = 'Duplo';
  else if (/espelho/.test(normalized)) category = 'Espelho';
  else if (/comum/.test(normalized)) category = 'Comum';

  const thicknessMatch = normalized.match(/(\d+)\s*mm/);
  const thickness = thicknessMatch ? parseInt(thicknessMatch[1], 10) : null;
  
  if (!category && thickness === null) {
    return null;
  }

  return { category, thickness };
}
