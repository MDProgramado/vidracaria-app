/**
 * Etapa 2d1: cada empresa conta do 1 o número do orçamento, o da OS e o código
 * do cliente (seção 7.4 do desenho), e o banco recusa número repetido na mesma
 * empresa (seção 7.3).
 */
import path from 'node:path';
import crypto from 'node:crypto';
import db from '../../config/database';
import { runAsCompany } from '../companyContext';
import { proximoNumero } from '../contadores';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const MIGRATIONS = {
  directory: path.join(__dirname, '../../database/migrations'),
  loadExtensions: ['.ts'],
};

const telefone = () => `71${crypto.randomInt(10_000_000, 99_999_999)}`;

async function novoCliente(companyId: string, extra: Record<string, unknown> = {}) {
  const [{ id }] = await db('clients')
    .insert({ company_id: companyId, name: 'Cliente do contador', phone: telefone(), ...extra })
    .returning('id');
  return id as string;
}

async function existeRestricao(nome: string) {
  const r = await db.raw('SELECT 1 FROM pg_constraint WHERE conname = ?', [nome]);
  return r.rows.length > 0;
}

async function existeTabela(nome: string) {
  return db.schema.hasTable(nome);
}

describe('contador por empresa', () => {
  const criadas: string[] = [];
  let A: Empresa;
  let B: Empresa;

  const nova = async (nome: string) => {
    const e = await criarEmpresaDeTeste(nome);
    criadas.push(e.companyId);
    return e;
  };

  afterAll(async () => {
    for (const id of criadas) await apagarEmpresaDeTeste(id);
  });

  // Primeiro, antes de existirem clientes com o mesmo código em duas empresas.
  it('a migration volta e vai de novo', async () => {
    // Só desfaz se a última migration aplicada for esta, para nunca desfazer outra.
    const ultima = await db('knex_migrations').orderBy('id', 'desc').first('name');
    expect(ultima.name).toBe('20261230_company_counters_e_numeros_por_empresa.ts');

    await db.migrate.down(MIGRATIONS);
    expect(await existeTabela('company_counters')).toBe(false);
    expect(await existeRestricao('clients_code_unique')).toBe(true);
    expect(await existeRestricao('budgets_company_number_unique')).toBe(false);

    await db.migrate.latest(MIGRATIONS);
    expect(await existeTabela('company_counters')).toBe(true);
    expect(await existeRestricao('clients_code_unique')).toBe(false);
    expect(await existeRestricao('clients_company_code_unique')).toBe(true);
    expect(await existeRestricao('budgets_company_number_unique')).toBe(true);
    expect(await existeRestricao('work_orders_company_number_unique')).toBe(true);
  });

  it('cada empresa conta do 1', async () => {
    A = await nova('Empresa A do contador');
    B = await nova('Empresa B do contador');

    await runAsCompany(A.companyId, async () => {
      expect(await proximoNumero('budget')).toBe(1);
      expect(await proximoNumero('budget')).toBe(2);
    });
    await runAsCompany(B.companyId, async () => {
      expect(await proximoNumero('budget')).toBe(1);
    });
    await runAsCompany(A.companyId, async () => {
      expect(await proximoNumero('order')).toBe(1);
      expect(await proximoNumero('client_code')).toBe(1);
    });
  });

  it('continua depois do maior número que a empresa já tem', async () => {
    const C = await nova('Empresa C do contador');
    const cliente = await novoCliente(C.companyId, { code: 7 });
    await db('budgets').insert({
      company_id: C.companyId,
      client_id: cliente,
      number: 41,
      status: 'EM_ELABORACAO',
      total: 100,
      deleted_at: new Date(),
    });

    await runAsCompany(C.companyId, async () => {
      expect(await proximoNumero('budget')).toBe(42);
      expect(await proximoNumero('client_code')).toBe(8);
    });
  });

  it('número gravado por fora não se repete', async () => {
    const cliente = await novoCliente(A.companyId);
    await db('budgets').insert({ company_id: A.companyId, client_id: cliente, number: 10, status: 'EM_ELABORACAO', total: 50 });

    await runAsCompany(A.companyId, async () => {
      expect(await proximoNumero('budget')).toBe(11);
    });
  });

  it('vinte pedidos ao mesmo tempo dão vinte números diferentes', async () => {
    const D = await nova('Empresa D do contador');
    const numeros = await runAsCompany(D.companyId, () =>
      Promise.all(Array.from({ length: 20 }, () => db.transaction((trx) => proximoNumero('order', trx)))),
    );
    expect([...numeros].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('transação desfeita não gasta o número', async () => {
    await runAsCompany(B.companyId, async () => {
      await expect(
        db.transaction(async (trx) => {
          expect(await proximoNumero('order', trx)).toBe(1);
          throw new Error('falha de propósito');
        }),
      ).rejects.toThrow('falha de propósito');
      expect(await proximoNumero('order')).toBe(1);
    });
  });

  it('sem empresa no contexto, falha', async () => {
    await expect(proximoNumero('budget')).rejects.toThrow('Requisição sem empresa no contexto');
  });

  it('o banco recusa número repetido na mesma empresa', async () => {
    const cA = await novoCliente(A.companyId);
    const cB = await novoCliente(B.companyId);
    const orcamento = (companyId: string, client_id: string, number: number) =>
      db('budgets').insert({ company_id: companyId, client_id, number, status: 'EM_ELABORACAO', total: 1 }).returning('id');

    const [{ id: oA }] = await orcamento(A.companyId, cA, 500);
    await expect(orcamento(A.companyId, cA, 500)).rejects.toMatchObject({ code: '23505' });
    const [{ id: oB }] = await orcamento(B.companyId, cB, 500);

    const os = (companyId: string, budget_id: string, number: number) =>
      db('work_orders').insert({ company_id: companyId, budget_id, number, status: 'AGUARDANDO_COMPRA' });
    await os(A.companyId, oA, 700);
    await expect(os(A.companyId, oA, 700)).rejects.toMatchObject({ code: '23505' });
    await os(B.companyId, oB, 700);

    await novoCliente(A.companyId, { code: 900 });
    await expect(novoCliente(A.companyId, { code: 900 })).rejects.toMatchObject({ code: '23505' });
    await novoCliente(B.companyId, { code: 900 });
  });
});
