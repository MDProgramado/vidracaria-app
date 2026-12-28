/**
 * Etapa 2b: helpers que filtram e gravam pela empresa do contexto
 * (seção 7.5 do desenho, "Filtro no código também"). Banco real.
 */
import db from '../../config/database';
import { scoped, withCompany } from '../companyScope';
import { currentCompanyId, runAsCompany } from '../companyContext';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';

describe('scoped, withCompany e runAsCompany', () => {
  let A: string;
  let B: string;
  let vidroA: string;
  let vidroB: string;

  beforeAll(async () => {
    A = (await criarEmpresaDeTeste('Empresa A do escopo')).companyId;
    B = (await criarEmpresaDeTeste('Empresa B do escopo')).companyId;
    const vidro = { name: 'Vidro do teste de escopo', category: 'TEMPERADO', thickness_mm: 8, cost_price: 60, sell_price: 100 };
    [{ id: vidroA }] = await db('glass_prices').insert({ ...vidro, company_id: A }).returning('id');
    [{ id: vidroB }] = await db('glass_prices').insert({ ...vidro, company_id: B }).returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A);
    await apagarEmpresaDeTeste(B);
  });

  it('scoped filtra pela empresa do contexto', async () => {
    const ids = await runAsCompany(A, () => scoped('glass_prices').whereIn('id', [vidroA, vidroB]).pluck('id'));
    expect(ids).toEqual([vidroA]);
  });

  it('scoped respeita o apelido da tabela', async () => {
    const ids = await runAsCompany(A, () =>
      scoped('glass_prices as g').whereIn('g.id', [vidroA, vidroB]).pluck('g.id'),
    );
    expect(ids).toEqual([vidroA]);
  });

  it('scoped usa a transação recebida', async () => {
    const trx = await db.transaction();
    try {
      const novo = await runAsCompany(B, async () => {
        const [{ id }] = await trx('glass_prices')
          .insert(withCompany({ name: 'Vidro só na transação', category: 'TEMPERADO', thickness_mm: 6, cost_price: 30, sell_price: 50 }))
          .returning('id');
        return scoped('glass_prices', trx).where('id', id).first();
      });
      expect(novo.company_id).toBe(B);
      await trx.rollback();
      expect(await db('glass_prices').where('id', novo.id).first()).toBeUndefined();
    } finally {
      if (!trx.isCompleted()) await trx.rollback();
    }
  });

  it('withCompany grava a empresa do contexto, em linha e em lista', async () => {
    await runAsCompany(A, async () => {
      expect(withCompany({ x: 1 })).toEqual({ x: 1, company_id: A });
      expect(withCompany([{ x: 1 }, { x: 2 }])).toEqual([
        { x: 1, company_id: A },
        { x: 2, company_id: A },
      ]);
    });
  });

  it('fora de requisição, scoped e withCompany falham com a mensagem clara', () => {
    expect(() => scoped('clients')).toThrow('Requisição sem empresa no contexto');
    expect(() => withCompany({})).toThrow('Requisição sem empresa no contexto');
  });

  it('runAsCompany põe a empresa no contexto e não vaza para fora', async () => {
    const dentro = await runAsCompany(B, async () => currentCompanyId());
    expect(dentro).toBe(B);
    expect(() => currentCompanyId()).toThrow('Requisição sem empresa no contexto');
  });

  it('criarEmpresaDeTeste e apagarEmpresaDeTeste não deixam sobra', async () => {
    const { companyId, userId } = await criarEmpresaDeTeste('Empresa descartável');
    await runAsCompany(companyId, () =>
      db('clients').insert(withCompany({ name: 'Cliente descartável', phone: '71988887777' })),
    );
    await apagarEmpresaDeTeste(companyId);
    expect(await db('companies').where('id', companyId).first()).toBeUndefined();
    expect(await db('users').where('id', userId).first()).toBeUndefined();
    expect(await db('clients').where('company_id', companyId).first()).toBeUndefined();
  });
});
