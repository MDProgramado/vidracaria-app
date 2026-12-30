/**
 * Etapa 2d3: company_id sem DEFAULT e índices de listas por empresa
 * (seções 7.2 e 8 do desenho).
 */
import { Knex } from 'knex';
import db from '../../config/database';
import * as migration from '../migrations/20261230_sem_default_de_empresa_e_indices';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';

class Desfazer extends Error {}

async function emTransacaoDesfeita(fn: (trx: Knex.Transaction) => Promise<void>): Promise<void> {
  await db
    .transaction(async (trx) => {
      await fn(trx);
      throw new Desfazer();
    })
    .catch((err) => {
      if (!(err instanceof Desfazer)) throw err;
    });
}

/** Roda num savepoint e devolve o código do erro do Postgres, ou null se gravou. */
async function codigoDoErro(trx: Knex.Transaction, fn: (t: Knex.Transaction) => Promise<unknown>): Promise<string | null> {
  try {
    await trx.transaction(async (sp) => {
      await fn(sp);
    });
    return null;
  } catch (err) {
    return (err as { code?: string }).code ?? 'sem-codigo';
  }
}

async function colunasComDefault(conn: Knex | Knex.Transaction): Promise<Array<{ table_name: string; column_default: string }>> {
  return conn('information_schema.columns')
    .where({ table_schema: 'public', column_name: 'company_id' })
    .whereNotNull('column_default')
    .select('table_name', 'column_default');
}

async function indices(conn: Knex | Knex.Transaction): Promise<Map<string, string>> {
  const { rows } = await conn.raw(`select indexname, indexdef from pg_indexes where schemaname = 'public'`);
  return new Map(rows.map((r: { indexname: string; indexdef: string }) => [r.indexname, r.indexdef]));
}

async function conferirDepoisDoUp(conn: Knex | Knex.Transaction): Promise<void> {
  expect(await colunasComDefault(conn)).toEqual([]);
  const atuais = await indices(conn);
  for (const novo of migration.INDICES_NOVOS) {
    expect({ nome: novo.nome, def: atuais.get(novo.nome) }).toEqual({
      nome: novo.nome,
      def: expect.stringContaining(`(company_id, ${novo.colunas.slice(1).join(', ')})`),
    });
  }
  for (const antigo of migration.INDICES_ANTIGOS) {
    expect({ nome: antigo.nome, existe: atuais.has(antigo.nome) }).toEqual({ nome: antigo.nome, existe: false });
  }
}

describe('company_id sem DEFAULT (etapa 2d3)', () => {
  it('gravar sem empresa dá erro', async () => {
    await emTransacaoDesfeita(async (trx) => {
      const [{ id: clientId }] = await trx('clients')
        .insert({ company_id: TEMPLATE_COMPANY_ID, name: 'Cliente da 2d3', phone: '71955550001' })
        .returning('id');
      const semEmpresa: Array<[string, Record<string, unknown>]> = [
        ['clients', { name: 'Cliente sem empresa', phone: '71955550002' }],
        ['budgets', { client_id: clientId, number: 950001, status: 'EM_ELABORACAO', total: 1 }],
        ['glass_prices', { name: 'Vidro sem empresa', category: 'TEMPERADO', thickness_mm: 8, cost_price: 1, sell_price: 2 }],
        ['notifications', { title: 'Sem empresa', message: 'x', type: 'INFO', read: false }],
      ];
      for (const [tabela, linha] of semEmpresa) {
        expect({ tabela, codigo: await codigoDoErro(trx, (t) => t(tabela).insert(linha)) }).toEqual({ tabela, codigo: '23502' });
      }
      // Ação da plataforma, sem empresa: a auditoria aceita nulo (7.2).
      const [log] = await trx('audit_logs')
        .insert({ action: 'TESTE_2D3', entity: 'teste', entity_id: 'x' })
        .returning('company_id');
      expect(log.company_id).toBeNull();
    });
  });

  it('nenhuma coluna company_id tem DEFAULT e as listas têm índice começando pela empresa', async () => {
    await conferirDepoisDoUp(db);
  });

  it('a migration volta e vai de novo', async () => {
    await emTransacaoDesfeita(async (trx) => {
      await migration.down(trx);

      const comDefault = await colunasComDefault(trx);
      expect(comDefault.map((c) => c.table_name).sort()).toEqual([...migration.TABELAS_COM_DEFAULT].sort());
      for (const c of comDefault) expect(c.column_default).toBe(`'${TEMPLATE_COMPANY_ID}'::uuid`);
      const depoisDoDown = await indices(trx);
      for (const antigo of migration.INDICES_ANTIGOS) {
        expect({ nome: antigo.nome, def: depoisDoDown.get(antigo.nome) }).toEqual({ nome: antigo.nome, def: antigo.def });
      }
      for (const novo of migration.INDICES_NOVOS) expect(depoisDoDown.has(novo.nome)).toBe(false);

      await migration.up(trx);
      await conferirDepoisDoUp(trx);
    });
  });
});
