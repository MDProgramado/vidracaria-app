/**
 * Servico de IA para sugestao de precos de insumos de vidracaria.
 *
 * Regras:
 * - A IA NUNCA sobrescreve preco ja cadastrado no banco (a integracao so consulta
 *   itens sem preco).
 * - Se o provedor nao for OpenRouter, nao houver chave ou a chamada falhar/expirar,
 *   o metodo retorna null e o item permanece sem preco para preenchimento manual.
 */
import { MARKET_PRICES, getPriceProfileFactor } from './marketPrices';
import { retrieveRelevantDocs, formatRagContext, type RagDocument } from './rag.service';
import {
  recordInteraction,
  getLearningContext,
  errorToFactor,
  type LearningContext,
} from './aiLearning.service';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const REQUEST_TIMEOUT_MS = 15000;

export interface ExtractedParams {
  tipo_produto?: string | null;
  subtipo?: string | null;
  largura_cm?: number | null;
  altura_cm?: number | null;
  tipo_vidro?: string | null;
  espessura_mm?: number | null;
  acessorios_extra?: string[] | null;
  inclui_mao_de_obra?: boolean;
}

export interface PriceSuggestion {
  vidro_price_per_m2: number;
  accessory_prices: Record<string, number>;
  labor_price: number;
  confidence: 'high' | 'medium' | 'low';
  /** ID do log de aprendizado, usado para registrar feedback posterior. */
  log_id?: string;
}

/**
 * Sugere precos de mercado via OpenRouter para os itens sem preco cadastrado.
 *
 * Antes da chamada, recupera documentos internos relevantes (orçamentos
 * anteriores, itens, templates e logs de aprendizado) via RAG e os inclui no
 * prompt como contexto, calibrando as sugestões com os preços praticados.
 *
 * @param extractedParams Parametros extraidos pelo parser do orcamento.
 * @param missingItems    Nomes/descricoes dos itens sem preco no banco.
 * @param profile         Perfil de preco da vidracaria (ECONOMICO|PADRAO|PREMIUM).
 * @param queryText       Texto original do pedido, usado na busca RAG.
 * @returns Sugestao com precos multiplicados pelo fator do perfil, ou null.
 */
export async function suggestPrices(
  extractedParams: ExtractedParams,
  missingItems: string[],
  profile: string = 'PADRAO',
  queryText?: string
): Promise<PriceSuggestion | null> {
  const provider = (process.env.AI_PROVIDER || 'openrouter').toLowerCase();
  if (provider !== 'openrouter') return null;

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  const factor = getPriceProfileFactor(profile);

  // Aprendizado: recupera o histórico de acertos/erros deste vidraceiro para
  // calibrar a sugestão (erro médio por tipo de produto + exemplos no prompt).
  let learning: LearningContext = { exemplos: [], erroMedio: 0, porProduto: [] };
  try {
    learning = await getLearningContext(extractedParams);
  } catch {
    learning = { exemplos: [], erroMedio: 0, porProduto: [] };
  }

  // Fator combinado: perfil de preço * ajuste do erro médio aprendido.
  // erro médio negativo => IA tende a sugerir acima => reduzir. Positivo => aumentar.
  const learningFactor = errorToFactor(learning.erroMedio);

  // RAG: recupera documentos internos relevantes para contextualizar a IA.
  const query = queryText || buildQueryFromParams(extractedParams);
  let ragContext = '';
  let ragDocs: RagDocument[] = [];
  try {
    ragDocs = await retrieveRelevantDocs(query, 5);
    ragContext = formatRagContext(ragDocs);
  } catch {
    // Se o RAG falhar, segue apenas com os preços de referência.
    ragContext = '';
    ragDocs = [];
  }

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
            {
              role: 'system',
              content:
                'Voce e um assistente de precificacao para vidracarias brasileiras. Responda APENAS com JSON valido, sem texto extra.',
            },
            {
              role: 'user',
              content: buildPrompt(extractedParams, missingItems, ragContext, learning),
            },
          ],
          temperature: 0.3,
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

    let parsed: Partial<PriceSuggestion>;
    try {
      parsed = JSON.parse(content);
    } catch {
      return null;
    }

    // Aplica o fator do perfil de preco e do erro médio aprendido.
    const applyFactors = (v: any): number => round(clampNumber(v, 0) * factor * learningFactor);
    const accessory_prices: Record<string, number> = {};
    for (const [name, price] of Object.entries(parsed.accessory_prices || {})) {
      accessory_prices[name] = applyFactors(price);
    }

    const confidence =
      parsed.confidence === 'high' || parsed.confidence === 'low' ? parsed.confidence : 'medium';

    const suggestion: PriceSuggestion = {
      vidro_price_per_m2: applyFactors(parsed.vidro_price_per_m2),
      accessory_prices,
      labor_price: applyFactors(parsed.labor_price),
      confidence,
    };

    // Registra no log de aprendizado a interação (falha silenciosa).
    const log = await logSuggestion(query, suggestion, ragDocs, {
      extractedParams,
      confidence,
    });
    if (log) suggestion.log_id = log.id;

    return suggestion;
  } catch {
    return null;
  }
}

function buildPrompt(
  extractedParams: ExtractedParams,
  missingItems: string[],
  ragContext: string,
  learning: LearningContext
): string {
  const contextualBlock = ragContext
    ? `CONTEXTO DA VIDRAÇARIA:
${ragContext}

Use essas informações reais para calibrar suas sugestões.

`
    : '';

  const learningBlock = buildLearningBlock(learning);

  return `Voce e um assistente de precificacao para vidracarias brasileiras.
Baseado nos parametros extraidos e nos precos de referencia, sugira precos REALISTAS.

${contextualBlock}${learningBlock}Parametros extraidos: ${JSON.stringify(extractedParams)}
Itens sem preco: ${JSON.stringify(missingItems)}
Precos de mercado: ${JSON.stringify(MARKET_PRICES)}

Responda APENAS JSON:
{
  "vidro_price_per_m2": number,
  "accessory_prices": { "nome_do_acessorio": number },
  "labor_price": number,
  "confidence": "high"|"medium"|"low"
}`;
}

/** Monta o bloco de aprendizado (histórico de acertos/erros) para o prompt. */
function buildLearningBlock(learning: LearningContext): string {
  if (!learning || learning.exemplos.length === 0) {
    return '';
  }

  const lines = learning.exemplos.map((ex) => {
    const erroTxt =
      ex.feedback === 'accepted'
        ? 'o vidraceiro aceitou'
        : `o vidraceiro ajustou de R$ ${ex.sugerido.toFixed(2)} para R$ ${ex.final.toFixed(2)}`;
    return `- ${ex.descricao}: você sugeriu R$ ${ex.sugerido.toFixed(2)}, ${erroTxt} (erro ${ex.erroPct}%)`;
  });

  const diretriz =
    learning.erroMedio < 0
      ? 'Você tende a sugerir ACIMA do preço aceito. Reduza suas sugestões.'
      : learning.erroMedio > 0
      ? 'Você tende a sugerir ABAIXO do preço aceito. Aumente suas sugestões.'
      : 'Suas sugestões estão bem calibradas. Mantenha o padrão.';

  return `HISTÓRICO DE APRENDIZADO (acertos/erros deste vidraceiro):
${lines.join('\n')}

Erro médio observado: ${learning.erroMedio}%
${diretriz}

Use essas informações para calibrar suas sugestões e ser mais preciso.

`;
}

/** Gera a consulta RAG a partir dos parâmetros extraídos (fallback sem texto). */
function buildQueryFromParams(extractedParams: ExtractedParams): string {
  const parts: string[] = [];
  if (extractedParams.tipo_produto) parts.push(extractedParams.tipo_produto);
  if (extractedParams.subtipo) parts.push(extractedParams.subtipo);
  if (extractedParams.tipo_vidro) parts.push(extractedParams.tipo_vidro);
  if (extractedParams.largura_cm && extractedParams.altura_cm) {
    parts.push(`${extractedParams.largura_cm}x${extractedParams.altura_cm}`);
  }
  if (extractedParams.espessura_mm) parts.push(`${extractedParams.espessura_mm}mm`);
  if (extractedParams.acessorios_extra && extractedParams.acessorios_extra.length > 0) {
    parts.push(...extractedParams.acessorios_extra);
  }
  return parts.join(' ');
}

/** Registra a sugestão no log de aprendizado (falha silenciosa, nunca quebra a IA). */
async function logSuggestion(
  query: string,
  suggestion: PriceSuggestion,
  ragDocs: any[],
  extra: { extractedParams?: ExtractedParams; confidence?: string } = {}
): Promise<{ id: string } | null> {
  try {
    return await recordInteraction({
      interactionText: query,
      extractedParams: extra.extractedParams,
      suggestedPrices: suggestion,
      confidence: extra.confidence,
      ragDocuments: ragDocs
        .slice(0, 5)
        .map((d) => ({ source: d.source, id: d.metadata?.id, score: d.score }))
        .filter((d) => d.id != null),
    });
  } catch {
    // Se o log não puder ser gravado (ex.: tabela ausente), segue sem erro.
    return null;
  }
}

function clampNumber(v: any, min: number): number {
  const n = Number(v);
  if (Number.isNaN(n)) return min;
  return Math.max(min, n);
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}