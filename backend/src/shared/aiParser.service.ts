/**
 * Serviço de IA para interpretar pedidos de orçamento em linguagem natural.
 *
 * O regex-based parser (modules/budgets/parser.ts) é rápido e barato, mas frágil
 * para texto livre (ex.: "montar orçamento de janela 1,5m 550 o metro quadrado").
 * Este serviço usa o LLM (OpenRouter) para interpretar o texto bruto e extrair os
 * campos estruturados do orçamento (produto, medidas, vidro, mão de obra, preço),
 * preenchendo as lacunas que o regex não consegue resolver.
 *
 * Regras:
 * - Só executa se o provedor for OpenRouter e houver chave configurada.
 * - NUNCA lança erro: em caso de falha/timeout, retorna null (o fluxo segue com regex).
 * - Retorna apenas campos com "confidence" para o parser decidir o que aproveitar.
 */
import { scoped } from "./companyScope";

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const REQUEST_TIMEOUT_MS = 15000;

/** Campos extraídos pelo LLM a partir do texto livre. */
export interface AiParsedBudget {
  product_type: string | null;
  product_subtype: string | null;
  /** Largura em centímetros. */
  width_cm: number | null;
  /** Altura em centímetros. */
  height_cm: number | null;
  /** Medida única declarada (ex.: "1,5m") — precisa de interpretação (largura/perímetro/altura). */
  single_measure_m: number | null;
  /** Área total diretamente declarada em m² (ex.: "120 m²"). */
  area_total_m2: number | null;
  /** Preço por metro quadrado declarado (ex.: "550 o metro quadrado"). */
  preco_m2: number | null;
  /** Tipo de vidro (ex.: "Temperado", "Comum", "Laminado"). */
  vidro: string | null;
  /** Espessura do vidro em mm. */
  espessura_mm: number | null;
  /** Número de folhas (quando informado). */
  folhas: number | null;
  /** Inclui mão de obra/instalação. */
  inclui_mao_de_obra: boolean;
  /** Nível de confiança geral da interpretação. */
  confidence: 'high' | 'medium' | 'low';
  /** Explicação opcional do raciocínio (para debug). */
  raciocinio: string;
}

/**
 * Interpreta um pedido de orçamento em linguagem natural via LLM.
 *
 * @param text Texto bruto do pedido (ex.: "montar orçamento de janela 1,5m 550 o metro quadrado").
 * @returns Resultado estruturado, ou null em caso de falha/sem chave.
 */
export async function aiParseBudget(text: string): Promise<AiParsedBudget | null> {
  const provider = (process.env.AI_PROVIDER || 'openrouter').toLowerCase();
  if (provider !== 'openrouter') return null;

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  if (!text || text.trim().length < 3) return null;

  const catalog = await buildCatalogContext();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: buildParsePrompt(text, catalog) },
          ],
          temperature: 0.1,
          response_format: { type: 'json_object' },
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) return null;

    const data = await response.json();
    const content: string = data?.choices?.[0]?.message?.content || '';
    if (!content) return null;

    const parsed = JSON.parse(content) as Partial<AiParsedBudget>;
    return normalize(parsed);
  } catch {
    return null;
  }
}

/** Prompt de sistema com as regras de interpretação (pt-BR). */
const SYSTEM_PROMPT = `Você é um assistente especializado em orçamentos de vidraçarias brasileiras.
Sua tarefa é interpretar pedidos feitos em linguagem natural e extrair os dados estruturados do orçamento.

Regras importantes:
- Trabalhe com medidas em CENTÍMETROS para largura/altura e METROS QUADRADOS para área.
- Se o cliente informar apenas UMA medida (ex.: "janela 1,5m"), preencha "single_measure_m" com o valor em metros
  e deixe width_cm/height_cm como null. Não invente a dimensão que falta.
- Se ele informar uma área total (ex.: "120 m²", "box de 120 metros"), preencha "area_total_m2".
- Largura x altura tem prioridade sobre área quando os dois aparecem.
- Um número grande sem unidade (ex.: "box 120 550 o metro quadrado") normalmente é a LARGURA em centímetros (120 => 120cm).
  Preencha "width_cm" com esse valor e avalie se faz sentido. Use "area_total_m2" apenas para "X m²" explícito
  ou "X metros quadrados". Evite "single_measure_m" para números puros grandes (>=100) — prefira "width_cm".
- Preço por metro quadrado (ex.: "550 o metro quadrado", "R$ 550/m²", "550,00 por m²") vai em "preco_m2".
- IMPORTANTE: preencha "preco_m2" SOMENTE se o cliente declarou um valor explicitamente no texto.
  NUNCA invente ou infira preço de mercado. Se o cliente não citou preço, deixe "preco_m2" como null.
- "instalação", "mão de obra", "colocar", "montar com instalação" => inclui_mao_de_obra = true.
- "vidro avulso" sem produto específico (ex.: "quero um vidro 2x1,5", "vidro 1m x 2m") => product_type = "VIDRO".
- Tipos de produto válidos: VIDRO, BOX, JANELA, PORTA, ESPELHO, TAMPO_MESA, SACADA, GUARDA_CORPO, FACHADA, DIVISORIA, COBERTURA.
- Tipos de vidro válidos: Temperado, Laminado, Duplo, Espelho, Comum.
- Use os tipos de produto e vidro do catálogo fornecido como referência.
- Responda APENAS com JSON válido, sem texto extra. Preencha TODOS os campos do schema, usando null quando não souber.`;

export interface CatalogContext {
  templates: string[];
  glasses: string[];
}

/** Busca no banco o catálogo (templates e vidros) para dar contexto ao LLM. */
/** Catálogo da empresa para o pedido à IA. Exportada só para o teste. */
export async function buildCatalogContext(): Promise<CatalogContext> {
  const ctx: CatalogContext = { templates: [], glasses: [] };
  try {
    const templates = await scoped('product_templates').select('id', 'name', 'category').where('is_active', true);
    ctx.templates = templates.map((t: any) => `${t.name} (${t.category})`);
  } catch {
    /* falha silenciosa */
  }
  try {
    const glasses = await scoped('glass_prices').select('name', 'category', 'thickness_mm');
    ctx.glasses = glasses.map((g: any) => `${g.name || g.category} ${g.thickness_mm || ''}mm`.trim());
  } catch {
    /* falha silenciosa */
  }
  return ctx;
}

function buildParsePrompt(text: string, catalog: CatalogContext): string {
  return `Interpreta o seguinte pedido de orçamento de vidraçaria e retorna o JSON estruturado.

PEDIDO DO CLIENTE:
"${text}"

CATÁLOGO DE PRODUTOS DISPONÍVEIS:
${catalog.templates.length ? catalog.templates.join('\n') : '(vazio)'}

TIPOS DE VIDRO DISPONÍVEIS:
${catalog.glasses.length ? catalog.glasses.join('\n') : '(vazio)'}

Responda APENAS com JSON neste schema exato:
{
  "product_type": "VIDRO|BOX|JANELA|PORTA|ESPELHO|TAMPO_MESA|SACADA|GUARDA_CORPO|FACHADA|DIVISORIA|COBERTURA|null",
  "product_subtype": "string|null",
  "width_cm": number|null,
  "height_cm": number|null,
  "single_measure_m": number|null,
  "area_total_m2": number|null,
  "preco_m2": number|null,
  "vidro": "Temperado|Laminado|Duplo|Espelho|Comum|null",
  "espessura_mm": number|null,
  "folhas": number|null,
  "inclui_mao_de_obra": boolean,
  "confidence": "high|medium|low",
  "raciocinio": "breve explicação do que foi entendido"
}`;
}

/** Valida e normaliza o JSON retornado pelo LLM. */
function normalize(raw: Partial<AiParsedBudget>): AiParsedBudget {
  const num = (v: any, min = 0): number | null => {
    const n = Number(v);
    return Number.isFinite(n) && n > min ? n : null;
  };

  const confidence =
    raw.confidence === 'high' || raw.confidence === 'low' ? raw.confidence : 'medium';

  return {
    product_type: validProduct(raw.product_type),
    product_subtype: typeof raw.product_subtype === 'string' ? raw.product_subtype : null,
    width_cm: num(raw.width_cm),
    height_cm: num(raw.height_cm),
    single_measure_m: num(raw.single_measure_m),
    area_total_m2: num(raw.area_total_m2),
    preco_m2: num(raw.preco_m2),
    vidro: validGlass(raw.vidro),
    espessura_mm: num(raw.espessura_mm),
    folhas: num(raw.folhas),
    inclui_mao_de_obra: Boolean(raw.inclui_mao_de_obra),
    confidence,
    raciocinio: typeof raw.raciocinio === 'string' ? raw.raciocinio : '',
  };
}

const VALID_PRODUCTS = [
  'VIDRO', 'BOX', 'JANELA', 'PORTA', 'ESPELHO', 'TAMPO_MESA', 'SACADA',
  'GUARDA_CORPO', 'FACHADA', 'DIVISORIA', 'COBERTURA',
];

const VALID_GLASS = ['Temperado', 'Laminado', 'Duplo', 'Espelho', 'Comum'];

function validProduct(v: any): string | null {
  if (typeof v !== 'string') return null;
  const up = v.trim().toUpperCase();
  return VALID_PRODUCTS.includes(up) ? up : null;
}

function validGlass(v: any): string | null {
  if (typeof v !== 'string') return null;
  const c = v.trim();
  return VALID_GLASS.find((g) => g.toLowerCase() === c.toLowerCase()) || null;
}
