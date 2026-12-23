export interface GlassInfo {
  category: string | null;
  thickness: number | null;
}

/** Categorias na ordem de prioridade (a primeira que aparecer no texto vence). */
const GLASS_CATEGORIES: Array<[RegExp, string]> = [
  [/temperado/, 'Temperado'],
  [/laminado/, 'Laminado'],
  [/duplo|insulado/, 'Duplo'],
  [/espelho/, 'Espelho'],
  [/comum/, 'Comum'],
  [/aramado/, 'Aramado'],
];

export function extractGlassInfo(text: string): GlassInfo | null {
  if (!text) return null;
  const normalized = text.toLowerCase();
  const category = GLASS_CATEGORIES.find(([re]) => re.test(normalized))?.[1] ?? null;

  const thicknessMatch = normalized.match(/(\d+)\s*mm/);
  const thickness = thicknessMatch ? parseInt(thicknessMatch[1], 10) : null;
  
  if (!category && thickness === null) {
    return null;
  }

  return { category, thickness };
}

/** Cores/acabamentos conhecidos, na forma normalizada (sem acento). */
export const GLASS_FINISHES = [
  'incolor', 'fume', 'verde', 'bronze', 'jateado', 'serigrafado', 'refletivo', 'bisote', 'cristal',
] as const;

export type GlassFinish = typeof GLASS_FINISHES[number];

export function normalizeGlassText(text: string): string {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Detecta a cor/acabamento do vidro pedido (ex.: "fumê", "verde", "jateada").
 * Retorna null quando o texto não fala a cor.
 */
export function extractGlassFinish(text: string): GlassFinish | null {
  const n = normalizeGlassText(text);
  if (/\bfume\b/.test(n)) return 'fume';
  if (/\bverde\b/.test(n)) return 'verde';
  if (/\bbronze\b/.test(n)) return 'bronze';
  if (/\bjatead[oa]\b/.test(n)) return 'jateado';
  if (/\bserigrafad[oa]\b/.test(n)) return 'serigrafado';
  if (/\brefletiv[oa]\b/.test(n)) return 'refletivo';
  if (/\bbisote\b/.test(n)) return 'bisote';
  if (/\bincolor\b/.test(n)) return 'incolor';
  if (/\bcristal\b/.test(n)) return 'cristal';
  return null;
}
