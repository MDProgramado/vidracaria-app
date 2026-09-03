import db from "../../config/database";
import {
  extractProductInfo,
  extractMeasuresInfo,
  extractGlassInfo,
  extractLaborInfo,
  extractPricingInfo,
  findTemplate,
  ProductInfo,
  MeasuresInfo,
  GlassInfo
} from "./extractors";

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

async function resolveGlassInfo(
  glassType: GlassInfo | null,
  template: any,
  warnings: string[],
  ambiguous_fields: string[]
) {
  if (glassType && glassType.category && glassType.thickness) {
    const glassInfo = await db('glass_prices')
      .where('category', glassType.category)
      .where('thickness_mm', glassType.thickness)
      .first();

    if (!glassInfo) {
      warnings.push(`Vidro ${glassType.category} ${glassType.thickness}mm não encontrado na tabela de preços.`);
      ambiguous_fields.push('glass_type_price');
    }
    return glassInfo || null;
  }
  if (template && template.default_glass_id) {
    return (await db('glass_prices').where('id', template.default_glass_id).first()) || null;
  }
  return null;
}

async function resolveLaborInfo(includeLabor: boolean, template: any) {
  if (!includeLabor || !template) return null;
  const laborItem = await db('template_items')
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
      warnings: ['Texto muito curto. Descreva o serviço com mais detalhes.'],
      ambiguous_fields: ['product_type', 'width', 'height', 'glass_type']
    };
  }

  const productType = extractProductInfo(text);
  const measures = extractMeasuresInfo(text);
  const glassType = extractGlassInfo(text);
  const includeLabor = extractLaborInfo(text);
  const pricing = extractPricingInfo(text);

  const { warnings, ambiguous_fields } = buildWarnings({ product: productType, measures, glass: glassType });

  const template = await resolveTemplate(productType, warnings);
  const glassInfo = await resolveGlassInfo(glassType, template, warnings, ambiguous_fields);
  const laborInfo = await resolveLaborInfo(includeLabor, template);

  return {
    product_type: productType ? productType.type : null,
    template_id: template ? template.id : null,
    template_matched: Boolean(template),
    width_cm: measures ? measures.width : null,
    height_cm: measures ? measures.height : null,
    total_area_m2: pricing.total_area_m2,
    unit_price_m2: pricing.unit_price_m2,
    glass_type_id: glassInfo ? glassInfo.id : null,
    glass_name: glassInfo ? glassInfo.name : null,
    include_labor: includeLabor,
    labor_type_id: laborInfo ? laborInfo.id : null,
    client_name: null,
    warnings,
    ambiguous_fields
  };
}
