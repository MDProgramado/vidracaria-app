/**
 * Atualiza os preços de um banco existente com a tabela de Salvador/BA
 * (src/database/data/tabelaPrecosSalvador.ts).
 *
 * Uso:
 *   npm run precos:atualizar:dev            # só mostra o que mudaria (padrão)
 *   npm run precos:atualizar:dev -- --aplicar
 *   (produção, após o build) npm run precos:atualizar -- --aplicar
 *
 * Em produção, rode com o superusuário, pelo container das migrations:
 *   docker compose --profile tools run --rm migrate npm run precos:atualizar -- --aplicar
 * Com a trava do banco (etapa 3b), o usuário do app sem empresa no contexto
 * não vê os preços e não grava nada: a transação volta e nada muda.
 *
 * Regras:
 * - Procura cada item pelo NOME (sem diferenciar maiúsculas) e atualiza custo,
 *   venda e, na mão de obra, o tipo de cobrança. Se o item não existir, cria.
 * - Itens com origem 'mantido' (que a planilha não cobre) são IGNORADOS: o
 *   script não sobrescreve preços que você já ajustou no sistema.
 * - Nada é apagado. Orçamentos já emitidos não mudam (REG-003).
 * - Mexe só na empresa modelo: é a tabela inicial das vidraçarias novas
 *   (seção 7.1 do desenho). As outras empresas cuidam dos próprios preços.
 */
import type { Knex } from 'knex';
import db from '../../config/database';
import { cache } from '../../shared/cache';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';
import { VIDROS, ACESSORIOS, MAO_DE_OBRA, REFERENCIA } from '../data/tabelaPrecosSalvador';

export type Linha = { tabela: string; item: string; acao: 'criar' | 'atualizar' | 'igual'; antes: string; depois: string };

const aplicar = process.argv.includes('--aplicar');

/** Lançado no fim da simulação para desfazer a transação. */
class Simulacao extends Error {}

function fmt(v: unknown): string {
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : String(v ?? '-');
}

async function findByName(trx: any, table: string, name: string) {
  const hasSoftDelete = await trx.schema.hasColumn(table, 'deleted_at');
  const q = trx(table).where('company_id', TEMPLATE_COMPANY_ID).whereRaw('LOWER(name) = LOWER(?)', [name]);
  if (hasSoftDelete) q.whereNull('deleted_at');
  return q.first();
}

/** Aplica a tabela dentro da transação dada e devolve o que mudou. */
export async function aplicarTabela(trx: Knex.Transaction): Promise<Linha[]> {
  const linhas: Linha[] = [];
  for (const v of VIDROS.filter((x) => x.origem !== 'mantido')) {
    const row = await findByName(trx, 'glass_prices', v.name);
    const depois = `${fmt(v.cost_price)} / ${fmt(v.sell_price)}`;
    if (!row) {
      linhas.push({ tabela: 'vidro', item: v.name, acao: 'criar', antes: '-', depois });
      await trx('glass_prices').insert({
        company_id: TEMPLATE_COMPANY_ID, name: v.name, category: v.category, thickness_mm: v.thickness_mm,
        cost_price: v.cost_price, sell_price: v.sell_price,
      });
      continue;
    }
    const antes = `${fmt(row.cost_price)} / ${fmt(row.sell_price)}`;
    const igual = antes === depois;
    linhas.push({ tabela: 'vidro', item: v.name, acao: igual ? 'igual' : 'atualizar', antes, depois });
    if (!igual) {
      await trx('glass_prices').where('id', row.id)
        .update({ cost_price: v.cost_price, sell_price: v.sell_price, updated_at: trx.fn.now() });
    }
  }

  for (const a of ACESSORIOS.filter((x) => x.origem !== 'mantido')) {
    const row = await findByName(trx, 'accessories', a.name);
    const depois = `${fmt(a.cost_price)} / ${fmt(a.sell_price)}`;
    if (!row) {
      linhas.push({ tabela: 'acessório', item: a.name, acao: 'criar', antes: '-', depois });
      await trx('accessories').insert({
        company_id: TEMPLATE_COMPANY_ID, name: a.name, category: a.category, unit: a.unit,
        cost_price: a.cost_price, sell_price: a.sell_price,
      });
      continue;
    }
    const antes = `${fmt(row.cost_price)} / ${fmt(row.sell_price)}`;
    const igual = antes === depois;
    linhas.push({ tabela: 'acessório', item: a.name, acao: igual ? 'igual' : 'atualizar', antes, depois });
    if (!igual) {
      await trx('accessories').where('id', row.id)
        .update({ cost_price: a.cost_price, sell_price: a.sell_price, updated_at: trx.fn.now() });
    }
  }

  for (const m of MAO_DE_OBRA.filter((x) => x.origem !== 'mantido')) {
    const row = await findByName(trx, 'labor_prices', m.name);
    const depois = `${fmt(m.base_price)} ${m.charge_type}`;
    if (!row) {
      linhas.push({ tabela: 'mão de obra', item: m.name, acao: 'criar', antes: '-', depois });
      await trx('labor_prices').insert({ company_id: TEMPLATE_COMPANY_ID, name: m.name, charge_type: m.charge_type, base_price: m.base_price });
      continue;
    }
    const antes = `${fmt(row.base_price)} ${row.charge_type}`;
    const igual = antes === depois;
    linhas.push({ tabela: 'mão de obra', item: m.name, acao: igual ? 'igual' : 'atualizar', antes, depois });
    if (!igual) {
      await trx('labor_prices').where('id', row.id)
        .update({ base_price: m.base_price, charge_type: m.charge_type, updated_at: trx.fn.now() });
    }
  }

  return linhas;
}

async function run(): Promise<void> {
  let linhas: Linha[] = [];

  await db.transaction(async (trx) => {
    linhas = await aplicarTabela(trx);
    // Simulação: o erro abaixo desfaz a transação inteira.
    if (!aplicar) throw new Simulacao();
  }).catch((err) => {
    if (!(err instanceof Simulacao)) throw err;
  });

  console.log(`Tabela de preços: ${REFERENCIA}`);
  console.log(aplicar ? 'Modo: APLICADO\n' : 'Modo: SIMULAÇÃO (nada foi gravado; use --aplicar)\n');
  console.table(linhas.map((l) => ({ Tabela: l.tabela, Item: l.item, Ação: l.acao, Antes: l.antes, Depois: l.depois })));
  const resumo = linhas.reduce<Record<string, number>>((acc, l) => ({ ...acc, [l.acao]: (acc[l.acao] || 0) + 1 }), {});
  console.log('Resumo:', resumo);

  if (aplicar) {
    // A listagem de preços fica em cache: limpa para a tela mostrar os novos valores.
    for (const key of ['config:glass_prices', 'config:accessories', 'config:labor_prices']) {
      await cache.invalidate(`${key}:*`).catch(() => {});
    }
  }
}

if (require.main === module) run()
  .then(() => db.destroy())
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('Falha ao atualizar preços:', err?.message || err);
    await db.destroy().catch(() => {});
    process.exit(1);
  });
