/**
 * Serviço de aprendizado contínuo da IA de precificação.
 *
 * Implementa o ciclo de retroalimentação:
 * 1. Cada interação da IA é registrada (interaction_text, extracted_params,
 *    suggested_prices).
 * 2. Quando o vidraceiro ajusta/confirma/rejeita um preço, o feedback é
 *    armazenado (recordFeedback) com o erro calculado.
 * 3. As próximas sugestões usam o contexto de aprendizado (getLearningContext)
 *    para calibrar a IA (erro médio por tipo de produto + exemplos de
 *    acertos/erros incluídos no prompt).
 * 4. getErrorStats fornece estatísticas para o dashboard de desempenho.
 *
 * Regras:
 * - A IA continua apenas SUGERINDO; o vidraceiro sempre revisa.
 * - Os dados de aprendizado são por empresa: cada vidraçaria aprende só com
 *   os próprios orçamentos.
 * - Falhas de gravação nunca quebram o fluxo principal.
 */
import db from '../config/database';
import { scoped, withCompany } from './companyScope';
import type { ExtractedParams, PriceSuggestion } from './ai.service';

export type FeedbackType = 'accepted' | 'adjusted' | 'rejected';

/** Dado do tipo de produto para agregação de aprendizado. */
interface ProductContext {
  chave: string;
  descricao: string;
  erroMedio: number;
  vezes: number;
}

export interface LearningContext {
  exemplos: Array<{
    descricao: string;
    sugerido: number;
    final: number;
    feedback: string;
    erroPct: number;
  }>;
  erroMedio: number;
  porProduto: ProductContext[];
}

export interface ErrorStats {
  total_interacoes: number;
  taxa_aceitacao: number;
  erro_medio_geral: number;
  erro_medio_por_produto: ProductContext[];
  por_feedback: Record<string, number>;
  confianca_media: string;
}

/**
 * Deriva uma chave canônica do tipo de produto/vidro a partir dos parâmetros
 * extraídos (ex.: 'temperado_8mm') para agrupar o aprendizado.
 */
function deriveProductKey(params: ExtractedParams | null): { chave: string; descricao: string } {
  const p = params || {};
  const vidro = p.tipo_vidro || p.tipo_produto || 'generico';
  const espessura = p.espessura_mm || '';
  const chave = normalizeKey(`${vidro}${espessura ? `_${espessura}mm` : ''}`);
  const descricao = [vidro, espessura ? `${espessura}mm` : '']
    .filter(Boolean)
    .join(' ');
  return { chave, descricao: descricao || 'Geral' };
}

function normalizeKey(text: string): string {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/gi, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

/** Multiplicador de erro médio aplicado às sugestões da IA (perfil de aprendizado). */
export function errorToFactor(errorMedioPct: number): number {
  // erro negativo => IA tende a sugerir acima do aceito => reduzir.
  return 1 + errorMedioPct / 100;
}

function safeParseJson(value: unknown): any {
  if (value == null) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(String(value));
  } catch {
    return null;
  }
}

function toNumber(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

/**
 * a. Registra cada interação da IA.
 */
export async function recordInteraction(
  params: {
    interactionText: string;
    extractedParams?: ExtractedParams | null;
    suggestedPrices?: PriceSuggestion | null;
    confidence?: string;
    /** Documentos RAG utilizados (coluna legada usada pela busca de aprendizado). */
    ragDocuments?: Array<{ source: string; id: string; score: number }> | null;
  }
): Promise<{ id: string } | null> {
  try {
    const rows = await db('ai_learning_logs')
      .insert(withCompany({
        interaction_text: params.interactionText,
        extracted_params: params.extractedParams
          ? JSON.stringify(params.extractedParams)
          : null,
        suggested_prices: params.suggestedPrices
          ? JSON.stringify(params.suggestedPrices)
          : null,
        confidence: params.confidence || null,
        // Colunas legadas (compatibilidade com o RAG de aprendizado).
        ai_suggestion: params.suggestedPrices
          ? JSON.stringify(params.suggestedPrices)
          : null,
        rag_document_used: params.ragDocuments
          ? JSON.stringify(params.ragDocuments)
          : null,
        feedback: 'AJUSTADO',
      }))
      .returning('id');
    return rows[0] ? { id: rows[0].id } : null;
  } catch {
    return null;
  }
}

/**
 * b. Registra o feedback do vidraceiro e calcula o erro (final - sugerido).
 * Devolve `false` quando o registro não é da empresa (nada muda). As outras
 * falhas continuam silenciosas.
 */
export async function recordFeedback(
  logId: string,
  finalPrices: PriceSuggestion,
  feedbackType: FeedbackType
): Promise<boolean> {
  const log = await scoped('ai_learning_logs').where('id', logId).first();
  if (!log) return false;
  try {

    const suggested = safeParseJson(log.suggested_prices) || {};
    const final = finalPrices || {};

    const suggestedVidro = toNumber(suggested.vidro_price_per_m2);
    const finalVidro = toNumber(final.vidro_price_per_m2);

    // erro = final - sugerido (percentual em relação ao sugerido)
    let errorDelta: number | null = null;
    if (suggestedVidro != null && finalVidro != null && suggestedVidro !== 0) {
      errorDelta = ((finalVidro - suggestedVidro) / suggestedVidro) * 100;
    } else {
      const suggestedTotal = toNumber(suggested.labor_price);
      const finalTotal = toNumber(final.labor_price);
      if (suggestedTotal != null && finalTotal != null && suggestedTotal !== 0) {
        errorDelta = ((finalTotal - suggestedTotal) / suggestedTotal) * 100;
      }
    }

    await scoped('ai_learning_logs').where('id', logId).update({
      final_prices: JSON.stringify(finalPrices),
      feedback_type: feedbackType,
      error_delta: errorDelta != null ? db.raw('?', [errorDelta]) : null,
      updated_at: db.fn.now(),
    });
  } catch {
    // falha silenciosa: feedback perdido nunca quebra o fluxo.
  }
  return true;
}

/**
 * c. Busca o contexto de aprendizado (últimos 10 logs com feedback)
 * para calibrar a próxima sugestão da IA.
 */
export async function getLearningContext(
  extractedParams?: ExtractedParams | null
): Promise<LearningContext> {
  try {
    const rows = await scoped('ai_learning_logs')
      .whereIn('feedback_type', ['accepted', 'adjusted'])
      .orderBy('created_at', 'desc')
      .limit(10)
      .select('*');

    const exemplos: LearningContext['exemplos'] = [];
    const erroPctPorChave: Record<string, number[]> = {};
    const descPorChave: Record<string, string> = {};

    for (const row of rows) {
      const suggested = safeParseJson(row.suggested_prices) || {};
      const final = safeParseJson(row.final_prices) || {};
      const sugerido = toNumber(suggested.vidro_price_per_m2) ?? toNumber(suggested.labor_price);
      const finalVal = toNumber(final.vidro_price_per_m2) ?? toNumber(final.labor_price);
      if (sugerido == null) continue;

      const erroPct = finalVal != null && sugerido !== 0
        ? ((finalVal - sugerido) / sugerido) * 100
        : 0;

      exemplos.push({
        descricao: row.search_text || row.interaction_text || 'Item',
        sugerido,
        final: finalVal ?? sugerido,
        feedback: row.feedback_type || 'adjusted',
        erroPct: Math.round(erroPct * 100) / 100,
      });

      const { chave, descricao } = deriveProductKey(
        safeParseJson(row.extracted_params) || extractedParams
      );
      if (!erroPctPorChave[chave]) {
        erroPctPorChave[chave] = [];
        descPorChave[chave] = descricao;
      }
      erroPctPorChave[chave].push(erroPct);
    }

    const porProduto: ProductContext[] = Object.entries(erroPctPorChave).map(
      ([chave, erros]) => {
        const soma = erros.reduce((acc, e) => acc + e, 0);
        return {
          chave,
          descricao: descPorChave[chave],
          erroMedio: Math.round((soma / erros.length) * 100) / 100,
          vezes: erros.length,
        };
      }
    );

    const erroMedio =
      exemplos.length > 0
        ? Math.round(
            (exemplos.reduce((acc, e) => acc + e.erroPct, 0) / exemplos.length) * 100
          ) / 100
        : 0;

    return { exemplos, erroMedio, porProduto };
  } catch {
    return { exemplos: [], erroMedio: 0, porProduto: [] };
  }
}

/**
 * d. Retorna estatísticas de desempenho da IA para o dashboard.
 */
export async function getErrorStats(): Promise<ErrorStats> {
  try {
    const totalRow = await scoped('ai_learning_logs')
      .count('* as total')
      .first();
    const total = Number(totalRow?.total || 0);

    const feedbackRows = await scoped('ai_learning_logs')
      .select('feedback_type')
      .count('* as qtd')
      .whereNotNull('feedback_type')
      .groupBy('feedback_type');

    const porFeedback: Record<string, number> = {};
    let accepted = 0;
    for (const row of feedbackRows) {
      const ft = row.feedback_type;
      if (ft) porFeedback[ft] = Number(row.qtd || 0);
      if (ft === 'accepted') accepted = Number(row.qtd || 0);
    }
    const taxaAceitacao = total > 0 ? Math.round((accepted / total) * 100) : 0;

    const erroRows = await scoped('ai_learning_logs')
      .select('extracted_params', 'error_delta')
      .whereNotNull('error_delta')
      .whereNotNull('feedback_type');

    const erroPorChave: Record<string, number[]> = {};
    const descPorChave: Record<string, string> = {};
    let somaGeral = 0;
    let countGeral = 0;

    for (const row of erroRows) {
      const e = toNumber(row.error_delta);
      if (e == null) continue;
      somaGeral += e;
      countGeral++;
      const { chave, descricao } = deriveProductKey(safeParseJson(row.extracted_params));
      if (!erroPorChave[chave]) {
        erroPorChave[chave] = [];
        descPorChave[chave] = descricao;
      }
      erroPorChave[chave].push(e);
    }

    const erroMedioPorProduto: ProductContext[] = Object.entries(erroPorChave).map(
      ([chave, erros]) => ({
        chave,
        descricao: descPorChave[chave],
        erroMedio: Math.round((erros.reduce((a, b) => a + b, 0) / erros.length) * 100) / 100,
        vezes: erros.length,
      })
    );

    const confRow = await scoped('ai_learning_logs')
      .select('confidence')
      .count('* as qtd')
      .whereNotNull('confidence')
      .groupBy('confidence')
      .orderByRaw('qtd DESC')
      .first();

    return {
      total_interacoes: total,
      taxa_aceitacao: taxaAceitacao,
      erro_medio_geral: countGeral > 0 ? Math.round((somaGeral / countGeral) * 100) / 100 : 0,
      erro_medio_por_produto: erroMedioPorProduto as ProductContext[],
      por_feedback: porFeedback,
      confianca_media: String(confRow?.confidence || 'medium'),
    };
  } catch {
    return {
      total_interacoes: 0,
      taxa_aceitacao: 0,
      erro_medio_geral: 0,
      erro_medio_por_produto: [],
      por_feedback: {},
      confianca_media: 'medium',
    };
  }
}
