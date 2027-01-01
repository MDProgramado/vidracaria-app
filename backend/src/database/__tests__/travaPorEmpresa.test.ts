/**
 * Etapa 3b: a trava do banco (RLS) nas tabelas com company_id (seções 7.5 e 9).
 * Os testes conectam como o usuário do app (vidracaria_app), para quem a trava
 * vale. O superusuário passa por cima dela.
 */
import { Knex } from 'knex';
import db from '../../config/database';
import * as migration from '../migrations/20261230_trava_por_empresa';
import { TABELAS_COM_TRAVA_DO_SUPORTE } from '../migrations/20270102_suporte_da_plataforma';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';
import { conexaoComoUsuarioDoApp } from '../../__tests__/helpers/usuarioDoApp';

class Desfazer extends Error {}

async function emTransacaoDesfeita(conn: Knex, fn: (trx: Knex.Transaction) => Promise<void>): Promise<void> {
  await conn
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

async function tabelasComEmpresa(): Promise<string[]> {
  return (
    await db('information_schema.columns')
      .where({ table_schema: 'public', column_name: 'company_id' })
      .orderBy('table_name')
      .pluck('table_name')
  ) as string[];
}

async function tabelasComTravaLigada(conn: Knex | Knex.Transaction): Promise<string[]> {
  const { rows } = await conn.raw(
    `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity order by 1`,
  );
  return rows.map((r: { relname: string }) => r.relname);
}

let app: Knex;
let A: string;
let B: string;

describe('trava por empresa (etapa 3b)', () => {
  beforeAll(async () => {
    app = await conexaoComoUsuarioDoApp();
    A = (await criarEmpresaDeTeste('Empresa A da trava')).companyId;
    B = (await criarEmpresaDeTeste('Empresa B da trava')).companyId;
    await db('clients').insert([
      { company_id: A, name: 'Cliente de A da trava', phone: '71955561001' },
      { company_id: B, name: 'Cliente de B da trava', phone: '71955561002' },
    ]);
  });

  afterAll(async () => {
    await app.destroy();
    await apagarEmpresaDeTeste(A);
    await apagarEmpresaDeTeste(B);
  });

  it('toda tabela com company_id tem a trava', async () => {
    const tabelas = await tabelasComEmpresa();
    // As tabelas com company_id das migrations depois da 3b entram com a trava delas.
    expect(tabelas).toEqual([...migration.TABELAS_COM_TRAVA, ...TABELAS_COM_TRAVA_DO_SUPORTE].sort());

    const ligadas = new Set(await tabelasComTravaLigada(db));
    const { rows: politicas } = await db.raw(
      `select tablename, qual, with_check from pg_policies
       where schemaname = 'public' and policyname = 'isolamento_empresa'`,
    );
    const porTabela = new Map(politicas.map((p: { tablename: string }) => [p.tablename, p]));
    for (const tabela of tabelas) {
      const politica = porTabela.get(tabela) as { qual: string; with_check: string } | undefined;
      expect({
        tabela,
        ligada: ligadas.has(tabela),
        qual: politica?.qual.includes("current_setting('app.company_id'"),
        with_check: politica?.with_check.includes("current_setting('app.company_id'"),
      }).toEqual({ tabela, ligada: true, qual: true, with_check: true });
    }
  });

  it('sem empresa, o usuário do app não vê nada', async () => {
    const [{ total }] = await db('clients').count({ total: '*' });
    expect(Number(total)).toBeGreaterThanOrEqual(2);
    for (const tabela of migration.TABELAS_COM_TRAVA) {
      const [{ total: visto }] = await app(tabela).count({ total: '*' });
      expect({ tabela, visto: Number(visto) }).toEqual({ tabela, visto: 0 });
    }
  });

  it('sem empresa, gravar é recusado', async () => {
    await emTransacaoDesfeita(app, async (trx) => {
      for (const tabela of migration.TABELAS_COM_TRAVA) {
        const codigo = await codigoDoErro(trx, (t) => t.raw(`INSERT INTO ?? (company_id) VALUES (?)`, [tabela, A]));
        expect({ tabela, codigo }).toEqual({ tabela, codigo: '42501' });
      }
    });
  });

  it('com a empresa A, vê só A e não grava em B', async () => {
    await emTransacaoDesfeita(app, async (trx) => {
      await trx.raw("select set_config('app.company_id', ?, true)", [A]);
      const empresas = await trx('clients').distinct().pluck('company_id');
      expect(empresas).toEqual([A]);
      expect(await trx('clients').where({ company_id: B }).update({ name: 'mudou' })).toBe(0);
      const codigo = await codigoDoErro(trx, (t) =>
        t('clients').insert({ company_id: B, name: 'Gravado em B por A', phone: '71955561003' }),
      );
      expect(codigo).toBe('42501');
    });
  });

  it('a migration volta e vai de novo', async () => {
    await emTransacaoDesfeita(db, async (trx) => {
      await migration.down(trx);
      const depoisDoDown = new Set(await tabelasComTravaLigada(trx));
      for (const tabela of migration.TABELAS_COM_TRAVA) expect({ tabela, ligada: depoisDoDown.has(tabela) }).toEqual({ tabela, ligada: false });

      await migration.up(trx);
      const depoisDoUp = new Set(await tabelasComTravaLigada(trx));
      for (const tabela of migration.TABELAS_COM_TRAVA) expect({ tabela, ligada: depoisDoUp.has(tabela) }).toEqual({ tabela, ligada: true });
    });
  });
});
