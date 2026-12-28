/**
 * Etapa 2b: a empresa B não vê, não edita e não apaga os clientes da A
 * (seção 9 do desenho: 404, não 403). Telefone único por empresa (7.3).
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('isolamento de clientes entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let cA: string;
  let anexoA: string;
  const NOME_A = 'Cliente Isolado da Empresa A';

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);
  const cliente = (nome: string, phone: string) => ({ name: nome, phone, privacy_accepted: true });

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A dos clientes');
    B = await criarEmpresaDeTeste('Empresa B dos clientes');
    const res = await comoA(request(app).post('/api/clients')).send(cliente(NOME_A, '71900000001'));
    expect(res.status).toBe(201);
    cA = res.body.id;
    await db('client_worksites').insert({ client_id: cA, nickname: 'Obra de A', company_id: A.companyId });
    await db('contacts').insert({ client_id: cA, name: 'Contato de A', company_id: A.companyId });
    [{ id: anexoA }] = await db('attachments')
      .insert({ client_id: cA, file_url: '/uploads/a.pdf', file_type: 'application/pdf', company_id: A.companyId })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('lista de B não mostra o cliente de A', async () => {
    const res = await comoB(request(app).get('/api/clients')).query({ search: NOME_A });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('detalhe, edição e exclusão do cliente de A: 404', async () => {
    expect((await comoB(request(app).get(`/api/clients/${cA}`))).status).toBe(404);
    expect((await comoB(request(app).put(`/api/clients/${cA}`)).send({ name: 'Invasor' })).status).toBe(404);
    expect((await comoB(request(app).delete(`/api/clients/${cA}`))).status).toBe(404);

    const deA = await comoA(request(app).get(`/api/clients/${cA}`));
    expect(deA.status).toBe(200);
    expect(deA.body.name).toBe(NOME_A);
  });

  it('obra e contato no cliente de A: 404 e nada gravado', async () => {
    const obra = await comoB(request(app).post(`/api/clients/${cA}/worksites`)).send({ nickname: 'Obra invasora' });
    const contato = await comoB(request(app).post(`/api/clients/${cA}/contacts`)).send({ name: 'Contato invasor' });
    expect(obra.status).toBe(404);
    expect(contato.status).toBe(404);
    expect(await db('client_worksites').where({ client_id: cA }).count('id as n').first()).toEqual({ n: '1' });
    expect(await db('contacts').where({ client_id: cA }).count('id as n').first()).toEqual({ n: '1' });
  });

  it('anexos do cliente de A: 404', async () => {
    expect((await comoB(request(app).get(`/api/clients/${cA}/attachments`))).status).toBe(404);
    expect((await comoB(request(app).delete(`/api/attachments/${anexoA}`))).status).toBe(404);
    expect((await comoB(request(app).delete(`/api/clients/attachments/${anexoA}`))).status).toBe(404);
    const anexo = await db('attachments').where({ id: anexoA }).first();
    expect(anexo.deleted_at).toBeNull();
  });

  it('B cadastra cliente com o telefone de um cliente de A', async () => {
    const res = await comoB(request(app).post('/api/clients')).send(cliente('Cliente da B', '71900000001'));
    expect(res.status).toBe(201);
    const noBanco = await db('clients').where({ id: res.body.id }).first();
    expect(noBanco.company_id).toBe(B.companyId);
  });

  it('cliente apagado de A não é reativado para B', async () => {
    const criado = await comoA(request(app).post('/api/clients')).send(cliente('Apagado da A', '71900000002'));
    expect((await comoA(request(app).delete(`/api/clients/${criado.body.id}`))).status).toBe(204);

    const res = await comoB(request(app).post('/api/clients')).send(cliente('Novo da B', '71900000002'));
    expect(res.status).toBe(201);
    expect(res.body.id).not.toBe(criado.body.id);
    const deA = await db('clients').where({ id: criado.body.id }).first();
    expect(deA.company_id).toBe(A.companyId);
    expect(deA.deleted_at).not.toBeNull();
  });

  it('telefone repetido na mesma empresa continua barrado', async () => {
    const res = await comoB(request(app).post('/api/clients')).send(cliente('Repetido da B', '71900000001'));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Telefone já cadastrado em outro cliente ativo');
  });
});
