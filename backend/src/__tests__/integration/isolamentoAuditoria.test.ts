/**
 * Etapa 2c2: a auditoria nasce na empresa de quem fez a mudança, e só essa
 * empresa vê o registro (seção 9 do desenho). B mexendo no que é de A
 * não gera auditoria.
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** O registro é gravado sem esperar a resposta: consulta até 20 vezes, de 100 em 100 ms. */
async function esperarAuditoria(entityId: string) {
  for (let i = 0; i < 20; i++) {
    const linha = await db('audit_logs').where('entity_id', entityId).first();
    if (linha) return linha;
    await esperar(100);
  }
  return undefined;
}

describe('isolamento da auditoria entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let gA: string;
  const vidro = { name: 'Vidro da A auditado', category: 'TEMPERADO', thickness_mm: 8, cost_price: 60, sell_price: 100 };

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da auditoria');
    B = await criarEmpresaDeTeste('Empresa B da auditoria');
    [{ id: gA }] = await db('glass_prices')
      .insert({ company_id: A.companyId, ...vidro })
      .returning('id');
  });

  afterAll(async () => {
    await db('audit_logs').where('entity_id', gA).del();
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('a auditoria de A nasce em A e só A vê', async () => {
    const put = await comoA(request(app).put(`/api/config/glass-prices/${gA}`)).send({ ...vidro, sell_price: 120 });
    expect(put.status).toBe(200);

    const linha = await esperarAuditoria(gA);
    expect(linha).toBeDefined();
    expect(linha.company_id).toBe(A.companyId);
    expect(linha.user_id).toBe(A.userId);

    const deA = await comoA(request(app).get('/api/audit'));
    expect(deA.status).toBe(200);
    expect(deA.body.map((l: any) => l.entity_id)).toContain(gA);

    const deB = await comoB(request(app).get('/api/audit'));
    expect(deB.status).toBe(200);
    expect(deB.body.filter((l: any) => l.entity_id === gA)).toHaveLength(0);
  });

  it('B mexendo no que é de A não gera auditoria', async () => {
    const put = await comoB(request(app).put(`/api/config/glass-prices/${gA}`)).send({ ...vidro, sell_price: 1 });
    expect(put.status).toBe(404);

    await esperar(500);
    const linhas = await db('audit_logs').where('entity_id', gA);
    expect(linhas).toHaveLength(1);
    expect(linhas[0].company_id).toBe(A.companyId);
  });

  it('filtros da auditoria não atravessam empresa', async () => {
    const filtrado = await comoB(request(app).get(`/api/audit?user_id=${A.userId}`));
    expect(filtrado.status).toBe(200);
    expect(filtrado.body).toEqual([]);
  });
});
