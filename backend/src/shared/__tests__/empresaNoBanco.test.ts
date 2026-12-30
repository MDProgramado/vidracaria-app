import knex, { Knex } from 'knex';
import config from '../../knexfile';
import db from '../../config/database';
import { runAsCompany } from '../companyContext';
import { instalarEmpresaNoBanco, sqlDaEmpresa } from '../empresaNoBanco';

const A = '0a0a0a0a-0000-4000-8000-00000000000a';
const B = '0b0b0b0b-0000-4000-8000-00000000000b';

const instancias: Knex[] = [];

function novoKnex(max = 1): Knex {
  const k = instalarEmpresaNoBanco(knex({ ...config.test, pool: { min: max, max } }));
  instancias.push(k);
  return k;
}

async function ler(conn: Knex | Knex.Transaction): Promise<string> {
  const res = await conn.raw("SELECT current_setting('app.company_id', true) AS c");
  return res.rows[0].c ?? '';
}

afterAll(async () => {
  await Promise.all(instancias.map((k) => k.destroy()));
});

describe('empresa no banco', () => {
  it('consulta solta leva a empresa do contexto', async () => {
    const k = novoKnex();
    expect(await runAsCompany(A, () => ler(k))).toBe(A);
  });

  it('sem contexto, nada é definido', async () => {
    const k = novoKnex();
    expect(await ler(k)).toBe('');
  });

  it('a empresa não passa para a próxima consulta da mesma conexão', async () => {
    const k = novoKnex();
    expect(await runAsCompany(A, () => ler(k))).toBe(A);
    expect(await ler(k)).toBe('');
  });

  it('transação do código leva a empresa', async () => {
    const k = novoKnex();
    await runAsCompany(A, async () => {
      expect(await k.transaction(async (trx) => ler(trx))).toBe(A);

      const trx = await k.transaction();
      expect(await ler(trx)).toBe(A);
      await trx.commit();

      const noSavepoint = await k.transaction(async (trx2) =>
        trx2.transaction(async (sp) => ler(sp)),
      );
      expect(noSavepoint).toBe(A);
    });
    expect(await ler(k)).toBe('');
  });

  it('erro na consulta fecha a transação', async () => {
    const k = novoKnex();
    // async/await: a consulta precisa rodar dentro do contexto, não no .then do expect.
    await expect(
      runAsCompany(A, async () => {
        await k.raw('SELECT 1/0');
      }),
    ).rejects.toThrow(/division by zero/);
    expect(await ler(k)).toBe('');
    const res = await k.raw('SELECT 1 AS um');
    expect(res.rows[0].um).toBe(1);
  });

  it('a conexão volta ao pool entre duas consultas', async () => {
    const k = novoKnex();
    await runAsCompany(A, async () => {
      expect(await ler(k)).toBe(A);
      expect(k.client.pool.numUsed()).toBe(0);
      expect(await ler(k)).toBe(A);
    });
  });

  it('duas empresas ao mesmo tempo, cada uma vê a sua', async () => {
    const k = novoKnex(2);
    const empresas = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? A : B));
    const vistas = await Promise.all(empresas.map((x) => runAsCompany(x, () => ler(k))));
    expect(vistas).toEqual(empresas);
  });

  it('empresa que não é UUID não chega ao banco', () => {
    expect(() => sqlDaEmpresa("x'; DROP TABLE users; --")).toThrow('Empresa inválida para o banco');
    expect(sqlDaEmpresa(A)).toBe(`BEGIN; SELECT set_config('app.company_id', '${A}', true)`);
  });

  it('o db do app já vem com o gancho', async () => {
    expect(await runAsCompany(A, () => ler(db))).toBe(A);
  });
});
