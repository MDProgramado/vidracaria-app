/**
 * Etapa 2c2: a empresa B não vê, não edita e não apaga a equipe nem os
 * usuários da A, e não liga nada a um membro da equipe da A (seção 9 do
 * desenho: 404, não 403). O e-mail continua único no sistema todo (7.3).
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

// 1 MB: o corpo chega em pedaços, como uma foto de celular.
const FOTO_1MB = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(1_000_000)]);

describe('isolamento de equipe e usuários entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let mA: string;
  let uA: string;
  let oB: string;
  const emailA = `usuario-a-${Date.now()}@teste.local`;
  const inicio = new Date(Date.now() + 3 * 86_400_000);
  const fim = new Date(inicio.getTime() + 3_600_000);
  const horario = { start_time: inicio.toISOString(), end_time: fim.toISOString() };

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da equipe');
    B = await criarEmpresaDeTeste('Empresa B da equipe');
    [{ id: mA }] = await db('team_members')
      .insert({ company_id: A.companyId, name: 'Membro da Equipe A', role: 'MEDIDOR', is_active: true })
      .returning('id');
    [{ id: uA }] = await db('users')
      .insert({
        company_id: A.companyId,
        name: 'Usuário da A',
        email: emailA,
        password_hash: 'sem-login-por-senha',
        role: 'USER',
      })
      .returning('id');
    const [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente da Equipe A', phone: '71955550001' })
      .returning('id');
    await db('budgets').insert({
      company_id: A.companyId,
      client_id: clienteA,
      number: 995001,
      status: 'AGUARDANDO_MEDICAO',
      total: 100,
    });
    const [{ id: clienteB }] = await db('clients')
      .insert({ company_id: B.companyId, name: 'Cliente da Equipe B', phone: '71955550002' })
      .returning('id');
    [{ id: oB }] = await db('budgets')
      .insert({ company_id: B.companyId, client_id: clienteB, number: 995101, status: 'AGUARDANDO_MEDICAO', total: 100 })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('A vê a própria equipe e os próprios usuários', async () => {
    const equipe = await comoA(request(app).get('/api/team'));
    expect(equipe.status).toBe(200);
    expect(equipe.body.map((m: any) => m.id)).toContain(mA);

    const usuarios = await comoA(request(app).get('/api/users'));
    expect(usuarios.status).toBe(200);
    expect(usuarios.body.map((u: any) => u.id)).toContain(uA);
  });

  it('B não vê, não edita e não apaga a equipe de A', async () => {
    const equipe = await comoB(request(app).get('/api/team'));
    expect(equipe.status).toBe(200);
    expect(equipe.body.map((m: any) => m.id)).not.toContain(mA);
    const comInativos = await comoB(request(app).get('/api/team?include_inactive=true'));
    expect(comInativos.status).toBe(200);
    expect(comInativos.body.map((m: any) => m.id)).not.toContain(mA);

    const editar = await comoB(request(app).put(`/api/team/${mA}`)).send({ name: 'Invasor' });
    expect(editar.status).toBe(404);
    const apagar = await comoB(request(app).delete(`/api/team/${mA}`));
    expect(apagar.status).toBe(404);

    const membro = await db('team_members').where('id', mA).first();
    expect(membro.name).toBe('Membro da Equipe A');
    expect(membro.is_active).toBe(true);
  });

  it('B não vê, não edita e não apaga os usuários de A', async () => {
    const lista = await comoB(request(app).get('/api/users'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((u: any) => u.id)).not.toContain(uA);

    const detalhe = await comoB(request(app).get(`/api/users/${uA}`));
    expect(detalhe.status).toBe(404);
    const editar = await comoB(request(app).put(`/api/users/${uA}`)).send({ name: 'Invasor' });
    expect(editar.status).toBe(404);
    const apagar = await comoB(request(app).delete(`/api/users/${uA}`));
    expect(apagar.status).toBe(404);

    const usuario = await db('users').where('id', uA).first();
    expect(usuario.name).toBe('Usuário da A');
    expect(usuario.deleted_at).toBeNull();
  });

  it('B não liga nada a um membro de A', async () => {
    const emailNovo = `usuario-b-membro-${Date.now()}@teste.local`;
    const criarUsuario = await comoB(request(app).post('/api/users')).send({
      name: 'Usuário B com membro de A',
      email: emailNovo,
      password: 'senha-forte',
      team_member_id: mA,
    });
    expect(criarUsuario.status).toBe(404);
    expect(await db('users').where('email', emailNovo)).toHaveLength(0);

    const editarUsuario = await comoB(request(app).put(`/api/users/${B.userId}`)).send({ team_member_id: mA });
    expect(editarUsuario.status).toBe(404);
    const admB = await db('users').where('id', B.userId).first();
    expect(admB.team_member_id).toBeNull();

    const agenda = await comoB(request(app).post('/api/schedule')).send({
      event_type: 'VISIT',
      budget_id: oB,
      team_member_ids: [mA],
      ...horario,
    });
    expect(agenda.status).toBe(404);
    const visita = await comoB(request(app).post('/api/visits/schedule')).send({
      event_type: 'VISITA_TECNICA',
      budget_id: oB,
      team_member_ids: [mA],
      ...horario,
    });
    expect(visita.status).toBe(404);
    const medir = await comoB(request(app).post(`/api/visits/${oB}/measure`))
      .field('measurer_id', mA)
      .field('real_width', '1.2')
      .field('real_height', '2.1')
      .attach('photos', FOTO_1MB, { filename: 'medida.png', contentType: 'image/png' });
    expect(medir.status).toBe(404);

    const eventosDeB = await db('schedule_events').where('company_id', B.companyId);
    expect(eventosDeB.filter((e: any) => (e.team_member_ids ?? []).includes(mA))).toHaveLength(0);
    expect(await db('measurements').where('budget_id', oB)).toHaveLength(0);
    const orcamento = await db('budgets').where('id', oB).first();
    expect(orcamento.status).toBe('AGUARDANDO_MEDICAO');
  });

  it('id de membro que não é UUID dá 404, sem erro do banco', async () => {
    const medir = await comoB(request(app).post(`/api/visits/${oB}/measure`))
      .field('measurer_id', 'nao-e-uuid')
      .field('real_width', '1.2')
      .field('real_height', '2.1');
    expect(medir.status).toBe(404);
    expect(JSON.stringify(medir.body)).not.toMatch(/uuid|22P02|select/i);
    expect(await db('measurements').where('budget_id', oB)).toHaveLength(0);

    const editarUsuario = await comoB(request(app).put(`/api/users/${B.userId}`)).send({ team_member_id: 'nao-e-uuid' });
    expect(editarUsuario.status).toBe(404);
    expect(JSON.stringify(editarUsuario.body)).not.toMatch(/uuid|22P02|select/i);
  });

  it('e-mail continua único no sistema todo', async () => {
    const repetido = await comoB(request(app).post('/api/users')).send({
      name: 'Outro com o mesmo e-mail',
      email: emailA,
      password: 'senha-forte',
    });
    expect(repetido.status).toBe(409);

    const lista = await comoB(request(app).get('/api/users'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((u: any) => u.id)).not.toContain(uA);
  });

  it('o que B cria fica em B', async () => {
    const membro = await comoB(request(app).post('/api/team')).send({ name: 'Membro da B', role: 'INSTALADOR' });
    expect(membro.status).toBe(201);
    const usuario = await comoB(request(app).post('/api/users')).send({
      name: 'Usuário da B',
      email: `usuario-b-${Date.now()}@teste.local`,
      password: 'senha-forte',
    });
    expect(usuario.status).toBe(201);

    const linhaMembro = await db('team_members').where('id', membro.body.id).first();
    expect(linhaMembro.company_id).toBe(B.companyId);
    const linhaUsuario = await db('users').where('id', usuario.body.id).first();
    expect(linhaUsuario.company_id).toBe(B.companyId);
  });
});
