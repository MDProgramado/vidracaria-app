/**
 * Serviço de RAG (Retrieval-Augmented Generation) para a vidraçaria.
 *
 * Antes de chamar a IA, recupera documentos internos relevantes (orçamentos
 * anteriores, itens, logs de aprendizado e templates) e os inclui no prompt
 * como contexto, tornando as sugestões mais precisas e personalizadas.
 *
 * A recuperação é baseada em busca textual no PostgreSQL usando a extensão
 * pg_trgm (similaridade de trigramas) e índices GIN, sem dependência de
 * embeddings externos.
 *
 * IMPORTANTE: o RAG é por empresa — nunca usa dados de outra vidraçaria e o
 * vidraceiro SEMPRE revisa as sugestões da IA. No SQL com similarity, o filtro
 * de empresa vai no WHERE; no caminho com ilike, vem do `scoped`.
 */
import db from '../config/database';
import { scoped } from './companyScope';
import { currentCompanyId } from './companyContext';

export type RagSource = 'budget' | 'item' | 'learning_log' | 'template';

export interface RagDocument {
  /** Origem do documento recuperado. */
  source: RagSource;
  /** Texto representativo do documento. */
  content: string;
  /** Metadados (id, data, cliente, total, etc.). */
  metadata: Record<string, any>;
  /** Similaridade (0..1) entre o documento e a consulta. */
  score: number;
}

const SIMILARITY_THRESHOLD = 0.15;

let pgTrgmChecked = false;
let pgTrgmAvailable = false;

/** Realiza a checagem (única) da disponibilidade da extensão pg_trgm. */
async function checkPgTrgm(): Promise<boolean> {
  if (pgTrgmChecked) return pgTrgmAvailable;
  pgTrgmChecked = true;
  try {
    if (db.client.config.client !== 'pg') {
      pgTrgmAvailable = false;
      return false;
    }
    const res = await db.raw(
      "SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm' LIMIT 1"
    );
    pgTrgmAvailable = res.rows && res.rows.length > 0;
  } catch {
    pgTrgmAvailable = false;
  }
  return pgTrgmAvailable;
}

/**
 * Sanitiza um texto para busca: minúsculas, sem acentos e sem caracteres
 * especiais. Melhora a similaridade entre a consulta e os search_text.
 */
export function sanitizeSearchText(text: unknown): string {
  if (!text) return '';
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/[^a-z0-9\s]/gi, ' ')   // remove caracteres especiais
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Gera variações da consulta para ampliar as chances de match. */
function buildQueryVariants(raw: string): string[] {
  const base = sanitizeSearchText(raw);
  const variants = new Set<string>();
  if (base) variants.add(base);

  // Ex.: "200x200" -> também busca "200 200"
  const dimensions = base.match(/\d+\s*x\s*\d+/g);
  if (dimensions) {
    for (const d of dimensions) {
      variants.add(d.replace(/\s*x\s*/, ' '));
    }
  }
  return Array.from(variants).filter(Boolean);
}

/** Retorna a expressão SQL de similaridade (ou fallback ILIKE). */
function simExpr(useTrgm: boolean): string {
  return useTrgm ? 'similarity(search_text, ?)' : '0';
}

/**
 * Recupera os documentos internos mais relevantes para a consulta.
 */
export async function retrieveRelevantDocs(
  queryText: string,
  limit = 5
): Promise<RagDocument[]> {
  const useTrgm = await checkPgTrgm();
  const variants = buildQueryVariants(queryText);
  const docs: RagDocument[] = [];

  if (variants.length === 0) return docs;

  const primary = variants[0];

  // ── Orçamentos anteriores ──────────────────────────────────────────────
  try {
    const budgets = await searchBudgets(primary, useTrgm, limit * 3);
    docs.push(...budgets);
  } catch {
    // fallback: tenta novamente sem trigram
    if (useTrgm) {
      try {
        docs.push(...(await searchBudgets(primary, false, limit * 3)));
      } catch {
        /* ignore */
      }
    }
  }

  // ── Itens de orçamento ─────────────────────────────────────────────────
  try {
    docs.push(...(await searchBudgetItems(primary, useTrgm, limit * 3)));
  } catch {
    /* ignore */
  }

  // ── Logs de aprendizado da IA (apenas feedback aceito/ajustado) ────────
  try {
    docs.push(...(await searchLearningLogs(primary, useTrgm, limit * 3)));
  } catch {
    /* ignore */
  }

  // ── Templates relacionados ─────────────────────────────────────────────
  try {
    docs.push(...(await searchTemplates(queryText)));
  } catch {
    /* ignore */
  }

  // Ordena por score desc e limita aos top K.
  docs.sort((a, b) => b.score - a.score);
  return docs.slice(0, limit);
}

async function searchBudgets(
  query: string,
  useTrgm: boolean,
  limit: number
): Promise<RagDocument[]> {
  if (useTrgm) {
    const res = await db.raw(
      `SELECT b.id, b.number, b.total, b.created_at, b.client_id,
              c.name AS client_name, b.search_text AS search_text,
              similarity(b.search_text, ?) AS score
       FROM budgets b
       LEFT JOIN clients c ON c.id = b.client_id
       WHERE b.company_id = ?
         AND b.search_text IS NOT NULL
         AND b.deleted_at IS NULL
         AND similarity(b.search_text, ?) > ?
       ORDER BY score DESC
       LIMIT ?`,
      [query, currentCompanyId(), query, SIMILARITY_THRESHOLD, limit]
    );
    return res.rows.map((r: any) => toBudgetDoc(r));
  }

  const rows = await scoped('budgets as b')
    .leftJoin('clients as c', 'c.id', 'b.client_id')
    .whereNull('b.deleted_at')
    .where((qb: any) => {
      qb.where('b.search_text', 'ilike', `%${query}%`)
        .orWhere('b.number', parseInt(query, 10) || -1);
    })
    .select(
      'b.id',
      'b.number',
      'b.total',
      'b.created_at',
      'b.client_id',
      'b.search_text',
      'c.name as client_name',
      db.raw('1 as score')
    )
    .orderBy('b.created_at', 'desc')
    .limit(limit);
  return rows.map((r: any) => toBudgetDoc(r));
}

function toBudgetDoc(r: any): RagDocument {
  const date = r.created_at
    ? new Date(r.created_at).toISOString().slice(0, 10)
    : '';
  return {
    source: 'budget',
    content: [
      `Orçamento #${r.number} - ${r.client_name || ''} - ${r.search_text || ''} - Total R$ ${Number(r.total || 0).toFixed(2)}`,
    ]
      .filter(Boolean)
      .join(' '),
    metadata: {
      id: r.id,
      date,
      client_id: r.client_id,
      client_name: r.client_name || '',
      number: r.number,
      total: Number(r.total || 0),
    },
    score: Number(r.score ?? 0),
  };
}

async function searchBudgetItems(
  query: string,
  useTrgm: boolean,
  limit: number
): Promise<RagDocument[]> {
  if (useTrgm) {
    const res = await db.raw(
      `SELECT bi.id, bi.description, bi.item_type, bi.unit_price, bi.budget_id,
              bi.search_text, b.number AS budget_number, b.created_at,
              c.name AS client_name,
              similarity(bi.search_text, ?) AS score
       FROM budget_items bi
       LEFT JOIN budgets b ON b.id = bi.budget_id
       LEFT JOIN clients c ON c.id = b.client_id
       WHERE bi.company_id = ?
         AND bi.search_text IS NOT NULL
         AND b.deleted_at IS NULL
         AND similarity(bi.search_text, ?) > ?
       ORDER BY score DESC
       LIMIT ?`,
      [query, currentCompanyId(), query, SIMILARITY_THRESHOLD, limit]
    );
    return res.rows.map((r: any) => toItemDoc(r));
  }

  const rows = await scoped('budget_items as bi')
    .leftJoin('budgets as b', 'b.id', 'bi.budget_id')
    .leftJoin('clients as c', 'c.id', 'b.client_id')
    .whereNull('b.deleted_at')
    .where('bi.search_text', 'ilike', `%${query}%`)
    .select(
      'bi.id',
      'bi.description',
      'bi.item_type',
      'bi.unit_price',
      'bi.budget_id',
      'bi.search_text',
      'b.number as budget_number',
      'b.created_at',
      'c.name as client_name',
      db.raw('1 as score')
    )
    .orderBy('b.created_at', 'desc')
    .limit(limit);
  return rows.map((r: any) => toItemDoc(r));
}

function toItemDoc(r: any): RagDocument {
  return {
    source: 'item',
    content: `${r.item_type} - ${r.description} - R$ ${Number(r.unit_price || 0).toFixed(2)}`,
    metadata: {
      id: r.id,
      budget_id: r.budget_id,
      budget_number: r.budget_number,
      description: r.description,
      item_type: r.item_type,
      unit_price: Number(r.unit_price || 0),
      client_name: r.client_name || '',
      date: r.created_at ? new Date(r.created_at).toISOString().slice(0, 10) : '',
    },
    score: Number(r.score ?? 0),
  };
}

async function searchLearningLogs(
  query: string,
  useTrgm: boolean,
  limit: number
): Promise<RagDocument[]> {
  const feedbacks = ['ACEITO', 'AJUSTADO', 'ACCEPTED', 'ADJUSTED'];

  if (useTrgm) {
    const res = await db.raw(
      `SELECT id, interaction_text, ai_suggestion, final_value, feedback,
              rag_document_used, created_at,
              similarity(search_text, ?) AS score
       FROM ai_learning_logs
       WHERE company_id = ?
         AND search_text IS NOT NULL
         AND similarity(search_text, ?) > ?
         AND UPPER(feedback) IN (${feedbacks.map(() => '?').join(',')})
       ORDER BY score DESC
       LIMIT ?`,
      [query, currentCompanyId(), query, SIMILARITY_THRESHOLD, ...feedbacks, limit]
    );
    return res.rows.map((r: any) => toLearningLogDoc(r));
  }

  const rows = await scoped('ai_learning_logs')
    .where('search_text', 'ilike', `%${query}%`)
    .whereRaw(`UPPER(feedback) IN (${feedbacks.map(() => '?').join(',')})`, feedbacks)
    .select('*')
    .orderBy('created_at', 'desc')
    .limit(limit);
  return rows.map((r: any) => toLearningLogDoc(r));
}

function toLearningLogDoc(r: any): RagDocument {
  const suggested = r.ai_suggestion
    ? typeof r.ai_suggestion === 'string'
      ? JSON.parse(r.ai_suggestion)
      : r.ai_suggestion
    : null;
  const final = r.final_value
    ? typeof r.final_value === 'string'
      ? JSON.parse(r.final_value)
      : r.final_value
    : null;

  const detail: string[] = [r.interaction_text];
  if (suggested && suggested.price != null) detail.push(`preço sugerido R$${suggested.price}`);
  if (final && final.price != null && final.price !== suggested?.price) {
    detail.push(`ajustado para R$${final.price}`);
  }

  return {
    source: 'learning_log',
    content: detail.join(' | '),
    metadata: {
      id: r.id,
      budget_id: r.budget_id,
      feedback: r.feedback,
      rag_document_used: r.rag_document_used,
      date: r.created_at ? new Date(r.created_at).toISOString().slice(0, 10) : '',
      ai_suggestion: suggested,
      final_value: final,
    },
    score: Number(r.score ?? 0),
  };
}

const TEMPLATE_KEYWORDS = ['box', 'janela', 'porta', 'espelho', 'sacada', 'fechamento'];

async function searchTemplates(queryText: string): Promise<RagDocument[]> {
  const lower = sanitizeSearchText(queryText);
  const mentionsKeyword = TEMPLATE_KEYWORDS.some((k) => lower.includes(k));
  if (!mentionsKeyword) return [];

  const templates = await scoped('product_templates')
    .whereNull('deleted_at')
    .where('is_active', true)
    .select('*');

  const docs: RagDocument[] = [];
  for (const t of templates) {
    const items = await scoped('template_items')
      .where('template_id', t.id)
      .orderBy('sort_order', 'asc')
      .select('*');

    let glassName = '';
    if (t.default_glass_id) {
      const glass = await scoped('glass_prices').where('id', t.default_glass_id).first();
      glassName = glass?.name || '';
    }

    const itemText = (await resolveTemplateItemNames(items)).join(', ');

    const searchable = sanitizeSearchText(
      `${t.name} ${t.category} ${itemText} ${glassName}`
    );
    // Apenas inclui templates cujo texto tem alguma relação com a consulta.
    const score = scoreMatch(searchable, lower);
    if (score <= 0) continue;

    docs.push({
      source: 'template',
      content: `${t.name}: itens: ${itemText || '—'}, vidro padrão: ${glassName || '—'}`,
      metadata: {
        id: t.id,
        name: t.name,
        category: t.category,
        default_glass_id: t.default_glass_id,
        default_glass_name: glassName,
        items: await resolveTemplateItemsMetadata(items),
      },
      score,
    });
  }

  return docs;
}

/** Resolve o nome legível de cada item do template a partir das tabelas de produto. */
async function resolveTemplateItemNames(items: any[]): Promise<string[]> {
  const names: string[] = [];
  for (const it of items) {
    if (!it.product_id) {
      names.push(it.item_type || '');
      continue;
    }
    let name = '';
    try {
      if (it.item_type === 'VIDRO') {
        const g = await scoped('glass_prices').where('id', it.product_id).first();
        name = g?.name || '';
      } else if (it.item_type === 'ACESSORIO') {
        const a = await scoped('accessories').where('id', it.product_id).first();
        name = a?.name || '';
      } else if (it.item_type === 'MAO_DE_OBRA') {
        const l = await scoped('labor_prices').where('id', it.product_id).first();
        name = l?.service_name || l?.name || '';
      }
    } catch {
      name = '';
    }
    names.push(name || it.item_type || '');
  }
  return names;
}

async function resolveTemplateItemsMetadata(items: any[]): Promise<any[]> {
  const names = await resolveTemplateItemNames(items);
  return items.map((it, index) => ({
    item_type: it.item_type,
    product_name: names[index],
    product_id: it.product_id || null,
    quantity_type: it.quantity_type,
    quantity_value: it.quantity_value,
  }));
}

/** Similaridade simples baseada em tokens compartilhados (fallback p/ templates). */
function scoreMatch(searchable: string, query: string): number {
  if (!query) return 0;
  if (searchable.includes(query)) return 0.5;
  const qtokens = query.split(' ').filter(Boolean);
  const stokens = new Set(searchable.split(' '));
  let hits = 0;
  for (const tk of qtokens) {
    if (stokens.has(tk) || Array.from(stokens).some((s) => s.includes(tk))) hits++;
  }
  return hits / qtokens.length * 0.5;
}

/**
 * Monta o trecho de contexto legível a partir dos documentos recuperados,
 * pronto para ser incluído no prompt da IA.
 */
export function formatRagContext(docs: RagDocument[]): string {
  const budgets = docs.filter((d) => d.source === 'budget');
  const items = docs.filter((d) => d.source === 'item');
  const templates = docs.filter((d) => d.source === 'template');
  const logs = docs.filter((d) => d.source === 'learning_log');

  const lines: string[] = [];

  if (budgets.length > 0) {
    lines.push('EXEMPLOS DE ORÇAMENTOS ANTERIORES:');
    for (const d of budgets) {
      const m = d.metadata;
      lines.push(
        `[${m.date || 'data desconhecida'}] Orçamento #${m.number} - Cliente ${m.client_name || '—'} - "${m.total}" - Total R$ ${Number(m.total).toFixed(2)}`
      );
      lines.push(`  > ${d.content}`);
    }
    lines.push('');
  }

  if (items.length > 0) {
    lines.push('ITENS COM PRECOS PRATICADOS:');
    for (const d of items) {
      lines.push(`- ${d.content}`);
    }
    lines.push('');
  }

  if (templates.length > 0) {
    lines.push('TEMPLATES RELACIONADOS:');
    for (const d of templates) {
      lines.push(`- ${d.content}`);
    }
    lines.push('');
  }

  if (logs.length > 0) {
    lines.push('HISTÓRICO DE SUGESTÕES DA IA:');
    for (const d of logs) {
      lines.push(`- ${d.content}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
