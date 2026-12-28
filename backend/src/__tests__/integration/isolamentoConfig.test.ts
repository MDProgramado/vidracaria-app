/**
 * Etapa 2b: preços, modelos, parâmetros e dados da empresa ficam em cada
 * empresa (seção 9 do desenho: 404, não 403), e o cache das rotas de preço
 * separa as empresas (7.5).
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;
type Recurso = 'glass-prices' | 'accessories' | 'labor-prices' | 'templates';

const RECURSOS: Recurso[] = ['glass-prices', 'accessories', 'labor-prices', 'templates'];
const TABELA: Record<Recurso, string> = {
  'glass-prices': 'glass_prices',
  accessories: 'accessories',
  'labor-prices': 'labor_prices',
  templates: 'product_templates',
};

describe('isolamento de preços, modelos, parâmetros e empresa', () => {
  let A: Empresa;
  let B: Empresa;
  const idDeA = {} as Record<Recurso, string>;

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  const corpo: Record<Recurso, object> = {
    'glass-prices': { name: 'Vidro da A', category: 'TEMPERADO', thickness_mm: 8, cost_price: 60, sell_price: 100 },
    accessories: { name: 'Puxador da A', category: 'PUXADOR', unit: 'UN', cost_price: 5, sell_price: 10 },
    'labor-prices': { name: 'Instalação da A', charge_type: 'POR_M2', base_price: 40 },
    templates: { name: 'Modelo da A', category: 'JANELA' },
  };

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da config');
    B = await criarEmpresaDeTeste('Empresa B da config');
    for (const r of RECURSOS) {
      const body =
        r === 'templates'
          ? { ...corpo.templates, items: [{ item_type: 'ACESSORIO', product_id: idDeA.accessories, quantity_type: 'FIXO', quantity_value: 2 }] }
          : corpo[r];
      const res = await comoA(request(app).post(`/api/config/${r}`)).send(body);
      expect(res.status).toBe(201);
      idDeA[r] = res.body.id;
    }
    expect((await comoA(request(app).put('/api/config/parameters')).send({ margem_padrao: 30 })).status).toBe(200);
    expect((await comoA(request(app).put('/api/config/company')).send({ name: 'Vidraçaria A' })).status).toBe(200);
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it.each(RECURSOS)('lista de %s de B não mostra o de A', async (r) => {
    const res = await comoB(request(app).get(`/api/config/${r}`));
    expect(res.status).toBe(200);
    expect(res.body.map((x: { id: string }) => x.id)).not.toContain(idDeA[r]);
  });

  it.each(RECURSOS)('edição e exclusão de %s de A: 404', async (r) => {
    // O PUT valida o corpo inteiro: manda um corpo válido, só com outro nome.
    const put = await comoB(request(app).put(`/api/config/${r}/${idDeA[r]}`)).send({ ...corpo[r], name: 'Invasor' });
    const del = await comoB(request(app).delete(`/api/config/${r}/${idDeA[r]}`));
    expect(put.status).toBe(404);
    expect(del.status).toBe(404);
    const deA = await db(TABELA[r]).where({ id: idDeA[r] }).first();
    expect(deA.name).not.toBe('Invasor');
  });

  it('itens do modelo de A não mudam quando B troca a lista de itens', async () => {
    const res = await comoB(request(app).put(`/api/config/templates/${idDeA.templates}`)).send({ ...corpo.templates, items: [] });
    expect(res.status).toBe(404);
    expect(await db('template_items').where({ template_id: idDeA.templates }).count('id as n').first()).toEqual({ n: '1' });
  });

  it('dados da empresa: B não vê nem altera os de A', async () => {
    const deB = await comoB(request(app).get('/api/config/company'));
    expect(deB.body?.name).not.toBe('Vidraçaria A');
    expect((await comoB(request(app).put('/api/config/company')).send({ name: 'Vidraçaria B' })).status).toBe(200);
    expect((await comoA(request(app).get('/api/config/company'))).body.name).toBe('Vidraçaria A');
    expect((await comoB(request(app).get('/api/config/company'))).body.name).toBe('Vidraçaria B');
  });

  it('parâmetros: B não vê nem altera os de A', async () => {
    expect((await comoB(request(app).get('/api/config/parameters'))).body.margem_padrao).toBeUndefined();
    expect((await comoB(request(app).put('/api/config/parameters')).send({ margem_padrao: 45 })).status).toBe(200);
    expect((await comoA(request(app).get('/api/config/parameters'))).body.margem_padrao).toBe(30);
    expect((await comoB(request(app).get('/api/config/parameters'))).body.margem_padrao).toBe(45);
  });

  it('cache: A e B recebem a própria lista de vidros', async () => {
    const ids = (res: request.Response) => res.body.map((x: { id: string }) => x.id);
    expect(ids(await comoA(request(app).get('/api/config/glass-prices')))).toContain(idDeA['glass-prices']);
    expect(ids(await comoB(request(app).get('/api/config/glass-prices')))).not.toContain(idDeA['glass-prices']);

    const novo = await comoB(request(app).post('/api/config/glass-prices')).send({ ...corpo['glass-prices'], name: 'Vidro da B' });
    expect(novo.status).toBe(201);
    const deA = ids(await comoA(request(app).get('/api/config/glass-prices')));
    expect(deA).toContain(idDeA['glass-prices']);
    expect(deA).not.toContain(novo.body.id);
    expect(ids(await comoB(request(app).get('/api/config/glass-prices')))).toContain(novo.body.id);
  });
});
