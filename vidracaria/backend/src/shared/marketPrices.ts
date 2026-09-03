/**
 * Base de preços de referência do mercado brasileiro de vidraçarias (2026).
 *
 * IMPORTANTE: estes são valores MÉDIOS de mercado e servem APENAS como ponto de
 * partida. São usados pelas sugestões de IA quando a tabela de preços do sistema
 * estiver vazia. O vidraceiro SEMPRE pode (e deve) ajustar os preços antes de
 * enviar o orçamento ao cliente.
 */

export type PriceProfile = 'ECONOMICO' | 'PADRAO' | 'PREMIUM';

export interface ReferencePrice {
  min: number;
  max: number;
  /** Valor médio de mercado usado como ponto de partida da sugestão. */
  media: number;
}

export interface MarketPrices {
  /** Preços de referência por m², no formato `tipo_espessura_mm`. */
  vidros: Record<string, ReferencePrice>;
  /** Preços de referência por unidade (salvo indicação). */
  acessorios: Record<string, ReferencePrice>;
  /** Preços de referência de mão de obra (por m² ou fixo). */
  mao_de_obra: Record<string, ReferencePrice>;
}

export const MARKET_PRICES: MarketPrices = {
  // ── VIDROS (preço por m²) ──────────────────────────────────────────────
  vidros: {
    'comum_4mm': { min: 80, max: 120, media: 100 },
    'comum_6mm': { min: 120, max: 160, media: 140 },
    'temperado_6mm': { min: 280, max: 350, media: 315 },
    'temperado_8mm': { min: 350, max: 450, media: 400 },
    'temperado_10mm': { min: 450, max: 550, media: 500 },
    'laminado_10mm': { min: 500, max: 650, media: 575 },
    'espelho_4mm': { min: 160, max: 220, media: 190 },
    'duplo_insulado': { min: 500, max: 700, media: 600 },
  },

  // ── ACESSÓRIOS (preço por unidade, salvo indicação) ────────────────────
  acessorios: {
    'kit_box_2_folhas': { min: 280, max: 350, media: 315 },
    'kit_box_4_folhas': { min: 390, max: 480, media: 435 },
    'puxador_cromado': { min: 30, max: 45, media: 38 },
    'perfil_inferior_box': { min: 80, max: 120, media: 100 },
    'vedacao_fina_metro': { min: 6, max: 10, media: 8 }, // por metro
    'roldana_box': { min: 20, max: 30, media: 25 },
    'silicone_transparente': { min: 20, max: 30, media: 25 },
    'parafuso_fixacao': { min: 1, max: 2, media: 1.5 },
  },

  // ── MÃO DE OBRA ────────────────────────────────────────────────────────
  mao_de_obra: {
    'instalacao_box_m2': { min: 100, max: 150, media: 125 }, // por m²
    'instalacao_janela_m2': { min: 80, max: 120, media: 100 }, // por m²
    'instalacao_porta_fixo': { min: 300, max: 400, media: 350 }, // fixo
    'instalacao_espelho_fixo': { min: 80, max: 150, media: 115 }, // fixo
    'visita_tecnica': { min: 50, max: 100, media: 75 }, // fixo
  },
};

/**
 * Retorna o fator multiplicador do perfil de preço da vidraçaria.
 * - 'economico': 0.85 (15% abaixo do mercado)
 * - 'padrao': 1.0 (preço de mercado)
 * - 'premium': 1.2 (20% acima do mercado)
 */
export function getPriceProfileFactor(profile: string): number {
  const key = (profile || '').trim().toLowerCase();
  if (key === 'economico') return 0.85;
  if (key === 'premium') return 1.2;
  return 1.0;
}

/**
 * Retorna o preço médio de um vidro a partir da categoria (ex.: 'temperado')
 * e espessura em mm, já ajustado pelo perfil de preço configurado.
 */
export function getGlassReferencePrice(
  category: string | null | undefined,
  thicknessMm: number | null | undefined,
  profile: PriceProfile = 'PADRAO'
): ReferencePrice | null {
  if (!category || !thicknessMm) return null;
  const key = normalizeGlassKey(category, thicknessMm);
  if (!key) return null;
  const base = MARKET_PRICES.vidros[key];
  if (!base) return null;
  return applyProfile(base, profile);
}

export function getAccessoryReferencePrice(
  name: string | null | undefined,
  profile: PriceProfile = 'PADRAO'
): ReferencePrice | null {
  if (!name) return null;
  const key = normalizeAccessoryKey(name);
  if (!key) return null;
  const base = MARKET_PRICES.acessorios[key];
  if (!base) return null;
  return applyProfile(base, profile);
}

export function getLaborReferencePrice(
  name: string | null | undefined,
  profile: PriceProfile = 'PADRAO'
): ReferencePrice | null {
  if (!name) return null;
  const key = normalizeLaborKey(name);
  if (!key) return null;
  const base = MARKET_PRICES.mao_de_obra[key];
  if (!base) return null;
  return applyProfile(base, profile);
}

function applyProfile(base: ReferencePrice, profile: PriceProfile): ReferencePrice {
  const adjust = getPriceProfileFactor(profile) - 1;
  return {
    min: round(base.min * (1 + adjust)),
    max: round(base.max * (1 + adjust)),
    media: round(base.media * (1 + adjust)),
  };
}

function normalizeGlassKey(category: string, thickness: number): string | null {
  const cat = category.toLowerCase().trim();
  const t = Math.round(thickness);
  if (cat.includes('comum')) return `comum_${t}mm`;
  if (cat.includes('temperado') || cat.includes('templado')) return `temperado_${t}mm`;
  if (cat.includes('laminado')) return `laminado_${t}mm`;
  if (cat.includes('espelho')) return `espelho_${t}mm`;
  if (cat.includes('insulado') || cat.includes('duplo') || cat.includes('termoacustico')) return 'duplo_insulado';
  return null;
}

function normalizeAccessoryKey(name: string): string | null {
  const n = name.toLowerCase();
  if (n.includes('kit box 4') || n.includes('box 4')) return 'kit_box_4_folhas';
  if (n.includes('kit box')) return 'kit_box_2_folhas';
  if (n.includes('puxador')) return 'puxador_cromado';
  if (n.includes('perfil inferior') || n.includes('perfil box')) return 'perfil_inferior_box';
  if (n.includes('veda')) return 'vedacao_fina_metro';
  if (n.includes('roldana')) return 'roldana_box';
  if (n.includes('silicone')) return 'silicone_transparente';
  if (n.includes('parafuso')) return 'parafuso_fixacao';
  return null;
}

function normalizeLaborKey(name: string): string | null {
  const n = name.toLowerCase();
  if (n.includes('box')) return 'instalacao_box_m2';
  if (n.includes('janela')) return 'instalacao_janela_m2';
  if (n.includes('porta')) return 'instalacao_porta_fixo';
  if (n.includes('espelho')) return 'instalacao_espelho_fixo';
  if (n.includes('visita') || n.includes('medi') || n.includes('medica')) return 'visita_tecnica';
  return null;
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}