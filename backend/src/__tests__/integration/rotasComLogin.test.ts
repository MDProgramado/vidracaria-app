/**
 * OS, financeiro e equipe exigem login, como as outras rotas. Sem isso, o
 * bloqueio de empresa (seção 7.6 do desenho) não vale nelas.
 *
 * Hoje o login delas vem do roteador de imagens de orçamento, montado em
 * '/api' no app.ts antes delas (router.use(authenticate)). Este teste acusa
 * se a ordem das rotas mudar e elas ficarem abertas.
 */
import request from 'supertest';
import app from '../../app';

const ROTAS: Array<[string, string]> = [
  ['get', '/api/orders'],
  ['get', '/api/orders/kanban'],
  ['post', '/api/orders'],
  ['get', '/api/finance/receivable'],
  ['get', '/api/finance/overview'],
  ['post', '/api/finance/payments'],
  ['get', '/api/team'],
  ['post', '/api/team'],
];

describe('rotas de OS, financeiro e equipe pedem login', () => {
  it.each(ROTAS)('%s %s sem token: 401', async (metodo, rota) => {
    const res = await (request(app) as any)[metodo](rota).send({});
    expect(res.status).toBe(401);
  });

  it('com o token de teste, a listagem de OS responde', async () => {
    const res = await request(app).get('/api/orders').set('Authorization', 'Bearer DUMMY_TOKEN_FOR_TESTS');
    expect(res.status).toBe(200);
  });
});
