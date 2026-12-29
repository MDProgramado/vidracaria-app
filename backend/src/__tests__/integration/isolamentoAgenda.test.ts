/**
 * Etapa 2c1: a empresa B não vê nem muda a agenda da A, e não agenda,
 * não mede e não fecha instalação no que é da A (seção 9 do desenho:
 * 404, não 403). Nada é gravado, nem arquivo.
 */
import crypto from 'node:crypto';
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

// 1 MB: o corpo chega em pedaços, como uma foto de celular.
const FOTO_1MB = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(1_000_000)]);

describe('isolamento de agenda, medição e instalação entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let oA: string;
  let osA: string;
  let eA: string;
  const inicio = new Date(Date.now() + 3 * 86_400_000);
  const fim = new Date(inicio.getTime() + 3_600_000);

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da agenda');
    B = await criarEmpresaDeTeste('Empresa B da agenda');
    const [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente da Agenda A', phone: '71966660001' })
      .returning('id');
    [{ id: oA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 996001, status: 'AGUARDANDO_MEDICAO', total: 200 })
      .returning('id');
    const [{ id: oAprovado }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 996002, status: 'APROVADO_OS_GERADA', total: 900 })
      .returning('id');
    [{ id: osA }] = await db('work_orders')
      .insert({ company_id: A.companyId, budget_id: oAprovado, number: 996001, status: 'PRONTO_PARA_INSTALACAO' })
      .returning('id');
    [{ id: eA }] = await db('schedule_events')
      .insert({
        company_id: A.companyId,
        budget_id: oA,
        event_type: 'VISIT',
        start_time: inicio,
        end_time: fim,
        team_member_ids: [],
        obs: 'Visita da A',
      })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  async function eAIgual() {
    const e = await db('schedule_events').where('id', eA).first();
    expect(e).toBeDefined();
    expect(e.deleted_at).toBeNull();
    expect(e.obs).toBe('Visita da A');
    expect(new Date(e.start_time).getTime()).toBe(inicio.getTime());
  }

  it('B não vê nem muda a agenda de A', async () => {
    const lista = await comoB(request(app).get('/api/schedule'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((e: any) => e.id)).not.toContain(eA);

    const pendentes = await comoB(request(app).get('/api/schedule/pending'));
    expect(pendentes.status).toBe(200);
    const texto = JSON.stringify(pendentes.body);
    expect(texto).not.toContain(oA);
    expect(texto).not.toContain(osA);

    const novoInicio = new Date(inicio.getTime() + 86_400_000).toISOString();
    const novoFim = new Date(fim.getTime() + 86_400_000).toISOString();
    const put = await comoB(request(app).put(`/api/schedule/${eA}`)).send({ obs: 'Invasor' });
    expect(put.status).toBe(404);
    const mover = await comoB(request(app).put(`/api/schedule/${eA}/move`)).send({ start_time: novoInicio, end_time: novoFim });
    expect(mover.status).toBe(404);
    const apagar = await comoB(request(app).delete(`/api/schedule/${eA}`));
    expect(apagar.status).toBe(404);

    await eAIgual();
  });

  it('B não agenda no que é de A', async () => {
    const horario = { start_time: inicio.toISOString(), end_time: fim.toISOString() };
    const visita = await comoB(request(app).post('/api/schedule')).send({ event_type: 'VISIT', budget_id: oA, ...horario });
    expect(visita.status).toBe(404);
    const instalacao = await comoB(request(app).post('/api/schedule')).send({ event_type: 'INSTALL', order_id: osA, ...horario });
    expect(instalacao.status).toBe(404);
    const pelaVisita = await comoB(request(app).post('/api/visits/schedule')).send({
      event_type: 'VISITA_TECNICA',
      budget_id: oA,
      ...horario,
    });
    expect(pelaVisita.status).toBe(404);

    const doOrcamento = await db('schedule_events').where('budget_id', oA);
    expect(doOrcamento.map((e: any) => e.id)).toEqual([eA]);
    const daOS = await db('schedule_events').where('order_id', osA);
    expect(daOS).toHaveLength(0);
  });

  it('B não registra medição nem instalação de A', async () => {
    const medir = await comoB(request(app).post(`/api/visits/${oA}/measure`))
      .field('measurer_id', crypto.randomUUID())
      .field('real_width', '1.2')
      .field('real_height', '2.1')
      .attach('photos', FOTO_1MB, { filename: 'medida.png', contentType: 'image/png' });
    expect(medir.status).toBe(404);

    const instalar = await comoB(request(app).post(`/api/installs/${osA}/complete`))
      .field('signed_by_name', 'Invasor')
      .attach('photos', FOTO_1MB, { filename: 'instalacao.png', contentType: 'image/png' });
    expect(instalar.status).toBe(404);

    const visitas = await comoB(request(app).get(`/api/visits/budget/${oA}`));
    expect(visitas.status).toBe(404);

    expect(await db('measurements').where('budget_id', oA)).toHaveLength(0);
    expect(await db('install_photos').where('order_id', osA)).toHaveLength(0);
    expect(await db('install_signatures').where('order_id', osA)).toHaveLength(0);
    const os = await db('work_orders').where('id', osA).first();
    expect(os.status).toBe('PRONTO_PARA_INSTALACAO');
    const orcamento = await db('budgets').where('id', oA).first();
    expect(orcamento.status).toBe('AGUARDANDO_MEDICAO');
  });

  it('B não liga o próprio evento a um orçamento ou OS de A', async () => {
    const [{ id: clienteB }] = await db('clients')
      .insert({ company_id: B.companyId, name: 'Cliente da Agenda B', phone: '71966660002' })
      .returning('id');
    const [{ id: oB }] = await db('budgets')
      .insert({ company_id: B.companyId, client_id: clienteB, number: 996101, status: 'AGUARDANDO_MEDICAO', total: 100 })
      .returning('id');
    const [{ id: eB }] = await db('schedule_events')
      .insert({
        company_id: B.companyId,
        budget_id: oB,
        event_type: 'VISIT',
        start_time: inicio,
        end_time: fim,
        team_member_ids: [],
        obs: 'Visita da B',
      })
      .returning('id');
    const horario = { start_time: inicio.toISOString(), end_time: fim.toISOString() };

    const criarComOSdeA = await comoB(request(app).post('/api/schedule'))
      .send({ event_type: 'VISIT', budget_id: oB, order_id: osA, ...horario });
    expect(criarComOSdeA.status).toBe(404);
    const editarComOSdeA = await comoB(request(app).put(`/api/schedule/${eB}`)).send({ order_id: osA });
    expect(editarComOSdeA.status).toBe(404);
    const editarComOrcamentoDeA = await comoB(request(app).put(`/api/schedule/${eB}`)).send({ budget_id: oA });
    expect(editarComOrcamentoDeA.status).toBe(404);

    expect(await db('schedule_events').where('order_id', osA)).toHaveLength(0);
    const daB = await db('schedule_events').where('id', eB).first();
    expect(daB.budget_id).toBe(oB);
    expect(daB.order_id).toBeNull();

    const lista = await comoB(request(app).get('/api/schedule'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((e: any) => e.id)).toContain(eB);
    expect(JSON.stringify(lista.body)).not.toContain('Cliente da Agenda A');

    // Um vínculo antigo, gravado antes desta etapa, também não mostra nada de A.
    await db('schedule_events').where('id', eB).update({ order_id: osA });
    const comVinculoAntigo = await comoB(request(app).get('/api/schedule'));
    expect(comVinculoAntigo.status).toBe(200);
    const doEvento = comVinculoAntigo.body.find((e: any) => e.id === eB);
    expect(doEvento.order_number).toBeNull();
    expect(JSON.stringify(comVinculoAntigo.body)).not.toContain('Cliente da Agenda A');
    await db('schedule_events').where('id', eB).update({ order_id: null });
  });
});
