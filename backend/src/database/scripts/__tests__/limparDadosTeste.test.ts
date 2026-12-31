/**
 * Testa scripts/sql/limpar-dados-teste.sql (rodado na VPS por
 * scripts/limpar-dados-teste.sh). Cada caso roda numa transação desfeita no
 * fim, para não apagar os dados que os outros testes usam.
 */
import fs from 'fs';
import path from 'path';
import type { Knex } from 'knex';
import db from '../../../config/database';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

const SQL = path.resolve(__dirname, '../../../../../scripts/sql/limpar-dados-teste.sql');

const MANTIDAS = [
  'glass_prices',
  'accessories',
  'labor_prices',
  'product_templates',
  'template_items',
  'budget_examples',
  'system_parameters',
  'company_settings',
  'companies',
  'knex_migrations',
  'knex_migrations_lock',
  // Etapa 5: a limpeza não apaga os admins da plataforma.
  'platform_admins',
];
// client_code_seq só existe em bancos antigos; o código do cliente sai de MAX(code) + 1.
const SEQUENCIAS_POSSIVEIS = ['budget_number_seq', 'order_number_seq', 'client_code_seq'];
let SEQUENCIAS: string[] = [];

async function contagens(conn: Knex | Knex.Transaction): Promise<Record<string, number>> {
  const { rows } = await conn.raw(`
    select table_name,
      (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]::text::int as total
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'`);
  return Object.fromEntries(rows.map((r: { table_name: string; total: number }) => [r.table_name, r.total]));
}

async function emTransacaoDesfeita(fn: (trx: Knex.Transaction) => Promise<void>) {
  const trx = await db.transaction();
  try {
    await fn(trx);
  } finally {
    await trx.rollback().catch(() => {});
  }
}

describe('limpar-dados-teste.sql', () => {
  let sql: string;
  const sequenciasAntes: Record<string, { last_value: string; is_called: boolean }> = {};

  beforeAll(async () => {
    sql = fs.readFileSync(SQL, 'utf8');
    const { rows: seqs } = await db.raw('select sequencename from pg_sequences where schemaname = ?', ['public']);
    SEQUENCIAS = SEQUENCIAS_POSSIVEIS.filter((s) => seqs.some((r: { sequencename: string }) => r.sequencename === s));
    expect(SEQUENCIAS).toEqual(expect.arrayContaining(['budget_number_seq', 'order_number_seq']));
    for (const s of SEQUENCIAS) {
      const { rows } = await db.raw(`select last_value, is_called from ${s}`);
      sequenciasAntes[s] = rows[0];
    }
  });

  afterAll(async () => {
    // Mexer em sequência pode não ser desfeito pelo rollback: devolve o valor de antes.
    for (const s of SEQUENCIAS) {
      const { last_value, is_called } = sequenciasAntes[s];
      await db.raw(`select setval('${s}', ?, ?)`, [last_value, is_called]);
    }
  });

  it('apaga os dados de teste e mantém preços, modelos e parâmetros', async () => {
    await emTransacaoDesfeita(async (trx) => {
      // Cria os próprios dados: outros testes podem ter esvaziado essas tabelas antes deste.
      await trx('clients').insert({ company_id: TEMPLATE_COMPANY_ID, name: 'Cliente de teste da limpeza', phone: '71999990000' });
      await trx('users').insert({ company_id: TEMPLATE_COMPANY_ID, name: 'Usuário da limpeza', email: 'limpeza@teste.local', password_hash: 'x' });
      await trx('platform_admins').insert({ name: 'Admin da limpeza', email: 'limpeza-plataforma@teste.local', password_hash: 'x' });
      await trx('glass_prices').insert({
        company_id: TEMPLATE_COMPANY_ID,
        name: 'Vidro da limpeza', category: 'teste', thickness_mm: 8, cost_price: 1, sell_price: 2,
      });
      const antes = await contagens(trx);
      expect(antes.clients).toBeGreaterThan(0);
      expect(antes.users).toBeGreaterThan(0);
      expect(antes.glass_prices).toBeGreaterThan(0);
      expect(antes.platform_admins).toBeGreaterThan(0);

      await trx.raw(sql);

      const depois = await contagens(trx);
      for (const [tabela, total] of Object.entries(depois)) {
        if (!MANTIDAS.includes(tabela)) expect({ tabela, total }).toEqual({ tabela, total: 0 });
      }
      for (const tabela of MANTIDAS.filter((t) => t !== 'company_settings' && t in antes)) {
        expect({ tabela, total: depois[tabela] }).toEqual({ tabela, total: antes[tabela] });
      }
      const empresa = await trx('company_settings').select('name', 'phone', 'company_id');
      expect(empresa).toEqual([{ name: 'Minha Vidraçaria', phone: '(00) 00000-0000', company_id: TEMPLATE_COMPANY_ID }]);
      const modelo = await trx('companies').where({ id: TEMPLATE_COMPANY_ID, is_template: true }).first();
      expect(modelo).toBeDefined();
    });
  });

  it('zera as sequências de numeração', async () => {
    await emTransacaoDesfeita(async (trx) => {
      await trx.raw(sql);
      for (const s of SEQUENCIAS) {
        const { rows } = await trx.raw(`select last_value, is_called from ${s}`);
        expect({ s, ...rows[0] }).toEqual({ s, last_value: '1', is_called: false });
      }
    });
  });

  it('apaga tabela que não está em lista nenhuma', async () => {
    await emTransacaoDesfeita(async (trx) => {
      await trx.raw('create table tabela_nova_teste (id int)');
      await trx.raw('insert into tabela_nova_teste values (1)');
      await trx.raw(sql);
      const { rows } = await trx.raw('select count(*)::int as total from tabela_nova_teste');
      expect(rows[0].total).toBe(0);
    });
  });

  it('falha sem apagar nada quando uma tabela mantida aponta para uma apagada', async () => {
    await emTransacaoDesfeita(async (trx) => {
      await trx.raw('alter table product_templates add column dono uuid references users(id)');
      const usuariosAntes = (await contagens(trx)).users;

      const ponto = await trx.transaction();
      await expect(ponto.raw(sql)).rejects.toThrow(/foreign key|referenc/i);
      await ponto.rollback().catch(() => {});

      expect((await contagens(trx)).users).toBe(usuariosAntes);
    });
  });
});
