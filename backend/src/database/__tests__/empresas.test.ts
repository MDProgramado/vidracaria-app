/**
 * Etapa 1 do SaaS (docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md,
 * seções 7.1 e 7.2): tabela companies, empresa modelo e company_id em todas as
 * tabelas de dados. Os testes que gravam rodam numa transação desfeita no fim.
 */
import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type { Knex } from 'knex';
import db from '../../config/database';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';

// platform_admins (etapa 5): os admins da plataforma não são de nenhuma empresa.
const GLOBAIS = ['knex_migrations', 'knex_migrations_lock', 'companies', 'platform_admins'];
const ACEITA_NULO = ['audit_logs'];
const GRANDES = ['budgets', 'budget_items', 'work_orders', 'clients', 'payments', 'schedule_events', 'audit_logs'];

const MIGRATION = path.resolve(__dirname, '../migrations/20261228_create_companies_and_company_id.ts');

async function emTransacaoDesfeita(fn: (trx: Knex.Transaction) => Promise<void>) {
  const trx = await db.transaction();
  try {
    await fn(trx);
  } finally {
    await trx.rollback().catch(() => {});
  }
}

// Códigos de erro do Postgres: o teste confere que a recusa veio da regra certa.
const FK = '23503';
const CHECK = '23514';
const REPETIDO = '23505';
const NULO = '23502';

/** Roda `fn` num savepoint e devolve o código do erro do Postgres, ou null se gravou. */
async function recusa(trx: Knex.Transaction, fn: (t: Knex.Transaction) => Promise<unknown>): Promise<string | null> {
  try {
    await trx.transaction(async (sp) => {
      await fn(sp);
    });
    return null;
  } catch (err) {
    return (err as { code?: string }).code ?? 'sem-codigo';
  }
}

async function tabelasDeDados(): Promise<string[]> {
  const { rows } = await db.raw(
    `select table_name from information_schema.tables
      where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name`,
  );
  return rows.map((r: { table_name: string }) => r.table_name).filter((t: string) => !GLOBAIS.includes(t));
}

async function criarEmpresaB(trx: Knex.Transaction): Promise<string> {
  const [b] = await trx('companies').insert({ name: 'Empresa B' }).returning(['id', 'status']);
  expect(b.status).toBe('ATIVA');
  return b.id;
}

describe('empresas (etapa 1)', () => {
  it('cria a empresa modelo com id fixo', async () => {
    const modelos = await db('companies').where({ is_template: true });
    expect(modelos).toHaveLength(1);
    expect(modelos[0]).toMatchObject({
      id: TEMPLATE_COMPANY_ID,
      name: 'Modelo da plataforma',
      status: 'ATIVA',
      deleted_at: null,
    });
  });

  it('toda tabela de dados tem company_id ligado a companies', async () => {
    const tabelas = await tabelasDeDados();
    expect(tabelas.length).toBeGreaterThanOrEqual(35);
    const { rows: colunas } = await db.raw(
      `select table_name, data_type, is_nullable from information_schema.columns
        where table_schema = 'public' and column_name = 'company_id'`,
    );
    const { rows: fks } = await db.raw(
      `select tc.table_name from information_schema.table_constraints tc
         join information_schema.key_column_usage kcu
           on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
         join information_schema.constraint_column_usage ccu
           on ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
        where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
          and kcu.column_name = 'company_id' and ccu.table_name = 'companies' and ccu.column_name = 'id'`,
    );
    for (const tabela of tabelas) {
      const col = colunas.find((c: { table_name: string }) => c.table_name === tabela);
      const temFk = fks.some((f: { table_name: string }) => f.table_name === tabela);
      expect({ tabela, tipo: col?.data_type, nulo: col?.is_nullable, temFk }).toEqual({
        tabela,
        tipo: 'uuid',
        nulo: ACEITA_NULO.includes(tabela) ? 'YES' : 'NO',
        temFk: true,
      });
    }
  });

  it('todo dado que já existia fica com a empresa modelo', async () => {
    for (const tabela of await tabelasDeDados()) {
      const [{ total }] = await db(tabela)
        .whereRaw('company_id is distinct from ?', [TEMPLATE_COMPANY_ID])
        .count({ total: '*' });
      expect({ tabela, total: Number(total) }).toEqual({ tabela, total: 0 });
    }
  });

  // Até a etapa 2d3, o DEFAULT punha na empresa modelo. Agora quem grava diz a empresa.
  it('dado gravado sem company_id é recusado', async () => {
    await emTransacaoDesfeita(async (trx) => {
      const recusou = await recusa(trx, (t) => t('clients').insert({ name: 'Cliente sem empresa', phone: '71999991111' }));
      expect(recusou).toBe(NULO);
    });
  });

  it('company_id de empresa que não existe é recusado', async () => {
    await emTransacaoDesfeita(async (trx) => {
      const recusou = await recusa(trx, (t) =>
        t('clients').insert({ name: 'Cliente fantasma', phone: '71999992222', company_id: randomUUID() }),
      );
      expect(recusou).toBe(FK);
    });
  });

  it('empresa modelo não pode ser bloqueada nem apagada', async () => {
    await emTransacaoDesfeita(async (trx) => {
      const modelo = (t: Knex.Transaction) => t('companies').where({ id: TEMPLATE_COMPANY_ID });
      expect(await recusa(trx, (t) => modelo(t).update({ status: 'BLOQUEADA' }))).toBe(CHECK);
      expect(await recusa(trx, (t) => modelo(t).update({ deleted_at: t.fn.now() }))).toBe(CHECK);
      expect(await recusa(trx, (t) => t('companies').insert({ name: 'Outro modelo', is_template: true }))).toBe(REPETIDO);
    });
  });

  it('empresa comum pode ser bloqueada', async () => {
    await emTransacaoDesfeita(async (trx) => {
      const b = await criarEmpresaB(trx);
      expect(
        await recusa(trx, (t) => t('companies').where({ id: b }).update({ status: 'BLOQUEADA', blocked_reason: 'Atraso' })),
      ).toBeNull();
      expect(await recusa(trx, (t) => t('companies').where({ id: b }).update({ status: 'OUTRA' }))).toBe(CHECK);
    });
  });

  it('company_settings tem uma linha por empresa', async () => {
    await emTransacaoDesfeita(async (trx) => {
      expect(
        await recusa(trx, (t) => t('company_settings').insert({ name: 'Segunda', company_id: TEMPLATE_COMPANY_ID })),
      ).toBe(REPETIDO);
      const b = await criarEmpresaB(trx);
      expect(await recusa(trx, (t) => t('company_settings').insert({ name: 'Empresa B', company_id: b }))).toBeNull();
    });
  });

  it('system_parameters: a mesma chave pode existir em empresas diferentes', async () => {
    await emTransacaoDesfeita(async (trx) => {
      const existente = await trx('system_parameters').where({ company_id: TEMPLATE_COMPANY_ID }).first();
      expect(existente).toBeDefined();
      const b = await criarEmpresaB(trx);
      const copia = { ...existente, company_id: b };
      expect(await recusa(trx, (t) => t('system_parameters').insert(copia))).toBeNull();
      expect(await recusa(trx, (t) => t('system_parameters').insert(copia))).toBe(REPETIDO);
    });
  });

  it('tabelas grandes têm índice por company_id', async () => {
    const { rows } = await db.raw(`select tablename, indexdef from pg_indexes where schemaname = 'public'`);
    for (const tabela of GRANDES) {
      const tem = rows.some(
        (r: { tablename: string; indexdef: string }) => r.tablename === tabela && r.indexdef.includes('(company_id)'),
      );
      expect({ tabela, tem }).toEqual({ tabela, tem: true });
    }
  });

  it('fiscal_config guarda o vínculo antigo com company_settings em company_settings_id', async () => {
    const { rows } = await db.raw(
      `select ccu.table_name as aponta_para from information_schema.table_constraints tc
         join information_schema.key_column_usage kcu
           on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
         join information_schema.constraint_column_usage ccu
           on ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
        where tc.constraint_type = 'FOREIGN KEY' and tc.table_name = 'fiscal_config'
          and kcu.column_name = 'company_settings_id'`,
    );
    expect(rows).toEqual([{ aponta_para: 'company_settings' }]);
  });

  it('TEMPLATE_COMPANY_ID do código é o mesmo da migration', () => {
    expect(fs.readFileSync(MIGRATION, 'utf8')).toContain(TEMPLATE_COMPANY_ID);
  });
});
