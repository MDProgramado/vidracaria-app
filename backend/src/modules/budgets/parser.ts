import { scoped } from "../../shared/companyScope";
import {
  extractProductInfo,
  extractMeasuresInfo,
  extractSingleMeasureM,
  extractGlassInfo,
  extractLaborInfo,
  extractPricingInfo,
  extractQuantityInfo,
  extractGlassFinish,
  normalizeGlassText,
  GLASS_FINISHES,
  findTemplate,
  ProductInfo,
  MeasuresInfo,
  GlassInfo
} from "./extractors";
import { aiParseBudget, AiParsedBudget } from "../../shared/aiParser.service";

export interface ParsedBudget {
  product_type: string | null;
  template_id: string | null;
  template_matched: boolean;
  width_cm: number | null;
  height_cm: number | null;
  glass_type_id: string | null;
  glass_name: string | null;
  include_labor: boolean;
  labor_type_id: string | null;
  client_name: string | null;
  /** Área total declarada diretamente no texto (m²) — ex.: "120 m²". */
  total_area_m2: number | null;
  /** Preço por metro quadrado declarado no texto — ex.: "550 reais por m²". */
  unit_price_m2: number | null;
  /** Medida única declarada em metros (ex.: "janela 1,5m"). Preenchida para o service interpretar. */
  single_measure_m: number | null;
  /** Número de folhas do produto (ex.: box 4 folhas). */
  folhas: number;
  /** Quantidade de peças iguais pedidas (ex.: "2 janelas"). Padrão 1. */
  pieces: number;
  /** Indica se a IA (LLM) foi acionada para interpretar o texto natural. */
  ai_used: boolean;
  /** Breve explicação da IA sobre o que foi entendido (para debug). */
  ai_reasoning: string | null;
  warnings: string[];
  ambiguous_fields: string[];
}

export { extractProductInfo as extractProductType, extractLaborInfo as extractLaborRequest, findTemplate };

export function extractMeasures(text: string): { width: number | null; height: number | null } {
  const result = extractMeasuresInfo(text);
  return result || { width: null, height: null };
}

export function extractGlassType(text: string): { category: string | null; thickness: number | null } {
  const result = extractGlassInfo(text);
  return result || { category: null, thickness: null };
}

export function buildWarnings(results: {
  product: ProductInfo | null;
  measures: MeasuresInfo | null;
  glass: GlassInfo | null;
}): { warnings: string[]; ambiguous_fields: string[] } {
  const warnings: string[] = [];
  const ambiguous_fields: string[] = [];

  if (!results.product) {
    warnings.push('Tipo de produto não identificado. O orçamento será criado apenas com os dados informados.');
    ambiguous_fields.push('product_type');
  }

  if (!results.measures || !results.measures.width || !results.measures.height) {
    warnings.push('Medidas não identificadas. Informe no formato: largura x altura (ex.: 200x200).');
    ambiguous_fields.push('width', 'height');
  }

  if (!results.glass || !results.glass.category || !results.glass.thickness) {
    warnings.push('Tipo de vidro não identificado completamente. Será necessário selecionar manualmente.');
    ambiguous_fields.push('glass_type');
  }

  return { warnings, ambiguous_fields };
}

async function resolveTemplate(productType: ProductInfo | null, warnings: string[]) {
  if (!productType) return null;
  const template = await findTemplate(productType);
  if (!template) {
    warnings.push(`Nenhum template encontrado para a categoria "${productType.type}".`);
  }
  return template;
}

/**
 * Entre vidros da mesma categoria e espessura, escolhe pela cor/acabamento
 * pedido. Sem cor no texto, prefere o incolor (ou cristal, no espelho) e depois
 * um vidro sem cor no nome. A ordem por nome deixa a escolha determinística.
 */
export function pickGlassByFinish(candidates: any[], finish: string | null): { glass: any | null; finishFound: boolean } {
  if (candidates.length === 0) return { glass: null, finishFound: false };
  const nameOf = (g: any) => normalizeGlassText(g.name || '');
  if (finish) {
    const hit = candidates.find((g) => nameOf(g).includes(finish));
    if (hit) return { glass: hit, finishFound: true };
  }
  const neutral =
    candidates.find((g) => nameOf(g).includes('incolor')) ||
    candidates.find((g) => nameOf(g).includes('cristal')) ||
    candidates.find((g) => !GLASS_FINISHES.some((f) => nameOf(g).includes(f))) ||
    candidates[0];
  return { glass: neutral, finishFound: !finish };
}

async function resolveGlassInfo(
  glassType: GlassInfo | null,
  finish: string | null,
  template: any,
  warnings: string[],
  ambiguous_fields: string[]
) {
  if (glassType && glassType.category && glassType.thickness) {
    const candidates = await scoped('glass_prices')
      .whereRaw('LOWER(category) = LOWER(?)', [glassType.category])
      .where('thickness_mm', glassType.thickness)
      .orderBy('name', 'asc');
    const { glass: glassInfo, finishFound } = pickGlassByFinish(candidates, finish);

    if (!glassInfo) {
      warnings.push(`Vidro ${glassType.category} ${glassType.thickness}mm não encontrado na tabela de preços.`);
      ambiguous_fields.push('glass_type_price');
    } else if (!finishFound) {
      warnings.push(
        `Vidro ${glassType.category} ${finish} ${glassType.thickness}mm não encontrado; usado "${glassInfo.name}". Confira o vidro.`
      );
      ambiguous_fields.push('glass_type');
    }
    return glassInfo || null;
  }
  if (template && template.default_glass_id) {
    return (await scoped('glass_prices').where('id', template.default_glass_id).first()) || null;
  }
  return null;
}

async function resolveLaborInfo(includeLabor: boolean, template: any) {
  if (!includeLabor || !template) return null;
  const laborItem = await scoped('template_items')
    .where('template_id', template.id)
    .where('item_type', 'MAO_DE_OBRA')
    .first();

  if (laborItem && laborItem.product_id) {
    return { id: laborItem.product_id };
  }
  return null;
}

export async function parseBudgetText(text: string): Promise<ParsedBudget> {
  if (!text || text.trim().length < 10) {
    return {
      product_type: null,
      template_id: null,
      template_matched: false,
      width_cm: null,
      height_cm: null,
      glass_type_id: null,
      glass_name: null,
      include_labor: false,
      labor_type_id: null,
      client_name: null,
      total_area_m2: null,
      unit_price_m2: null,
      single_measure_m: null,
      folhas: 1,
      pieces: 1,
      ai_used: false,
      ai_reasoning: null,
      warnings: ['Texto muito curto. Descreva o serviço com mais detalhes.'],
      ambiguous_fields: ['product_type', 'width', 'height', 'glass_type']
    };
  }

  let productType = extractProductInfo(text);
  let measures = extractMeasuresInfo(text);
  let glassType = extractGlassInfo(text);
  let includeLabor = extractLaborInfo(text);
  let pricing = extractPricingInfo(text);
  let singleMeasureM = extractSingleMeasureM(text);

  // ── Camada de IA (linguagem natural) ────────────────────────────────────
  // O regex é rápido e cobre os padrões comuns. Quando ele falha em campos
  // críticos (produto, medidas/área) ou o texto usa linguagem natural/fluxa
  // ("montar orçamento de...", medida única), acionamos o LLM para interpretar.
  let aiResult = null;
  const hasDimensions = Boolean(measures && measures.width && measures.height);
  const hasArea = pricing.total_area_m2 != null && pricing.total_area_m2 > 0;
  const naturalPhrasing = /\b(montar|fazer|quero|preciso|gostaria|me monta|orçamento de|orcamento de|por favor)\b/i.test(text);

  const needsAi =
    !productType ||
    (!hasDimensions && !hasArea) ||
    singleMeasureM != null ||
    naturalPhrasing;

  if (needsAi) {
    aiResult = await aiParseBudget(text);
  }

  // Mescla o resultado da IA apenas onde o regex não preencheu (nunca sobrescreve).
  if (aiResult) {
    const merged = mergeWithAi(
      { productType, measures, glassType, includeLabor, pricing, singleMeasureM },
      aiResult
    );
    productType = merged.productType;
    measures = merged.measures;
    glassType = merged.glassType;
    includeLabor = merged.includeLabor;
    pricing = merged.pricing;
    singleMeasureM = merged.singleMeasureM;
  }

  const { warnings, ambiguous_fields } = buildWarnings({ product: productType, measures, glass: glassType });

  const template = await resolveTemplate(productType, warnings);
  const glassFinish = extractGlassFinish(text);
  const glassInfo = await resolveGlassInfo(glassType, glassFinish, template, warnings, ambiguous_fields);
  const laborInfo = await resolveLaborInfo(includeLabor, template);

  return {
    product_type: productType ? productType.type : null,
    template_id: template ? template.id : null,
    template_matched: Boolean(template),
    width_cm: measures ? measures.width : null,
    height_cm: measures ? measures.height : null,
    total_area_m2: pricing.total_area_m2,
    unit_price_m2: pricing.unit_price_m2,
    single_measure_m: singleMeasureM,
    folhas: productType?.folhas || 1,
    pieces: extractQuantityInfo(text),
    ai_used: Boolean(aiResult),
    ai_reasoning: aiResult ? aiResult.raciocinio : null,
    glass_type_id: glassInfo ? glassInfo.id : null,
    glass_name: glassInfo ? glassInfo.name : null,
    include_labor: includeLabor,
    labor_type_id: laborInfo ? laborInfo.id : null,
    client_name: null,
    warnings,
    ambiguous_fields
  };
}

/**
 * Mescla o resultado da interpretação por IA sobre o resultado do regex.
 * A IA preenche APENAS campos que o regex deixou ausentes/ambíguos, nunca
 * sobrescreve uma extração confiável do regex.
 */
function mergeWithAi(
  base: {
    productType: ProductInfo | null;
    measures: MeasuresInfo | null;
    glassType: GlassInfo | null;
    includeLabor: boolean;
    pricing: { total_area_m2: number | null; unit_price_m2: number | null };
    singleMeasureM: number | null;
  },
  ai: AiParsedBudget
) {
  const out = {
    productType: base.productType,
    measures: base.measures,
    glassType: base.glassType,
    includeLabor: base.includeLabor,
    pricing: { ...base.pricing },
    singleMeasureM: base.singleMeasureM,
  };

  // Produto: o regex é prioridade; só usa o da IA se o regex não achou.
  if (!out.productType && ai.product_type) {
    out.productType = {
      type: ai.product_type,
      subtype: ai.product_subtype || defaultSubtype(ai.product_type),
      folhas: ai.folhas || 1,
    };
  }

  // Medidas: apenas se o regex não extraiu largura×altura e a IA trouxe.
  if (!out.measures && ai.width_cm && ai.height_cm) {
    out.measures = { width: ai.width_cm, height: ai.height_cm };
    out.singleMeasureM = null;
  } else if (!out.measures && ai.width_cm && !ai.height_cm) {
    // Apenas a largura foi informada (ex.: "box de 0,80 de largura").
    // Repassa como medida única (em metros) para o service tratar como largura com altura padrão.
    out.singleMeasureM = Math.round(ai.width_cm) / 100;
    out.measures = null;
  } else if (ai.single_measure_m != null && out.singleMeasureM == null) {
    // Medida única detectada (largura/perímetro/etc.) — repassa ao service.
    out.singleMeasureM = ai.single_measure_m;
  }

  // Área total: só preenche se o regex não achou área nem medidas.
  if (out.pricing.total_area_m2 == null && !out.measures && ai.area_total_m2) {
    out.pricing.total_area_m2 = ai.area_total_m2;
    out.singleMeasureM = null;
  }

  // Preço por m²: só se o regex não extraiu.
  if (out.pricing.unit_price_m2 == null && ai.preco_m2) {
    out.pricing.unit_price_m2 = ai.preco_m2;
  }

  // Vidro: se o regex não identificou categoria e a IA trouxe.
  if (!out.glassType && (ai.vidro || ai.espessura_mm)) {
    out.glassType = { category: ai.vidro || null, thickness: ai.espessura_mm || null };
  } else if (out.glassType && out.glassType.thickness == null && ai.espessura_mm) {
    out.glassType = { ...out.glassType, thickness: ai.espessura_mm };
  }

  // Mão de obra: a IA só adiciona (nunca remove o que o regex detectou).
  if (!out.includeLabor) {
    out.includeLabor = Boolean(ai.inclui_mao_de_obra);
  }

  return out;
}

/** Subtipo padrão para um tipo de produto quando o LLM só informou o tipo. */
function defaultSubtype(type: string): string {
  switch (type) {
    case 'BOX': return 'CORRER_2F';
    case 'JANELA': return 'CORRER_2F';
    case 'PORTA': return 'CORRER_1F';
    case 'SACADA': return 'RETRATIL';
    default: return 'PADRAO';
  }
}
