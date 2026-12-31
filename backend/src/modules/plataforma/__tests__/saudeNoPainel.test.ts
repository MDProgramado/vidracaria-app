/**
 * Etapa 5: a saúde do sistema vai para o painel da plataforma (seção 7.5 do
 * desenho). O backup do app sai: o backup do banco fica só no `db-backup` do
 * compose (decisão do Maicon, 2026-12-31).
 */
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { criarOuTrocarAdmin } from '../../../database/scripts/criarAdminDaPlataforma';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';

const EMAIL = `saude-${Date.now()}@teste.local`;

describe('saúde do sistema no painel', () => {
  let tokenDaPlataforma: string;
  let empresa: Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

  beforeAll(async () => {
    const { senha } = await criarOuTrocarAdmin(EMAIL, 'Admin da saúde', db);
    const res = await request(app).post('/api/plataforma/login').send({ email: EMAIL, password: senha });
    tokenDaPlataforma = res.body.token;
    empresa = await criarEmpresaDeTeste('Empresa da saúde');
  });

  afterAll(async () => {
    await db('platform_admins').where({ email: EMAIL }).del();
    await apagarEmpresaDeTeste(empresa.companyId);
  });

  const comPlataforma = () => ({ Authorization: `Bearer ${tokenDaPlataforma}` });
  const comEmpresa = () => ({ Authorization: `Bearer ${empresa.token}` });

  it('o admin da plataforma vê a saúde detalhada', async () => {
    const res = await request(app).get('/api/plataforma/saude').set(comPlataforma());
    expect(res.status).toBe(200);
    expect(res.body.checks).toHaveProperty('database');
    expect(res.body.checks).not.toHaveProperty('last_backup');
  });

  it('e as métricas', async () => {
    const res = await request(app).get('/api/plataforma/saude/metricas').set(comPlataforma());
    expect(res.status).toBe(200);
  });

  it('ADMIN de empresa não vê', async () => {
    for (const rota of ['/api/plataforma/saude', '/api/plataforma/saude/metricas']) {
      const res = await request(app).get(rota).set(comEmpresa());
      expect([rota, res.status]).toEqual([rota, 401]);
    }
  });

  it('as rotas antigas não existem mais', async () => {
    const detalhada = await request(app).get('/health/detailed').set(comPlataforma());
    expect(detalhada.status).toBe(404);
    const metricas = await request(app).get('/health/metrics').set(comPlataforma());
    expect(metricas.status).toBe(404);
    for (const [metodo, rota] of [['post', '/api/maintenance/backup'], ['get', '/api/maintenance/backup/status']] as const) {
      const res = await request(app)[metodo](rota).set(comPlataforma());
      expect([rota, res.status >= 200 && res.status < 300]).toEqual([rota, false]);
    }
  });

  it('a saúde pública continua aberta e sem a parte de backup', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.checks).not.toHaveProperty('last_backup');
  });
});
