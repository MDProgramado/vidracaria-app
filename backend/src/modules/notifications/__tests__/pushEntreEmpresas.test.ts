/**
 * Etapa 4: o endpoint de push é do navegador e é único no banco. Com a trava,
 * a empresa B não enxerga a inscrição que o mesmo navegador fez em A. Uma
 * função SECURITY DEFINER pequena libera o endpoint antes da inscrição nova.
 */
import type { Express } from 'express';
import request from 'supertest';
import db from '../../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';
import { conexaoComoUsuarioDoApp } from '../../../__tests__/helpers/usuarioDoApp';
import * as migracao from '../../../database/migrations/20261231_funcao_liberar_endpoint_push';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const ENDPOINT = `https://push.exemplo/x-${Date.now()}`;
const INSCRICAO = { endpoint: ENDPOINT, keys: { p256dh: 'chave-p256dh', auth: 'chave-auth' } };

describe('push quando o navegador troca de vidraçaria (etapa 4)', () => {
  let A: Empresa;
  let B: Empresa;
  let app: Express;
  let fechar: () => Promise<void>;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Push A');
    B = await criarEmpresaDeTeste('Push B');
    const carregado = await carregarComoUsuarioDoApp(() => require('../../../app').default as Express);
    app = carregado.modulo;
    fechar = carregado.fechar;
  });

  afterAll(async () => {
    await fechar();
    await db('push_subscriptions').where('endpoint', ENDPOINT).del();
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('o navegador passa de A para B', async () => {
    const deA = await request(app).post('/api/notifications/subscribe').set('Authorization', `Bearer ${A.token}`).send(INSCRICAO);
    expect(deA.status).toBe(201);
    const deB = await request(app).post('/api/notifications/subscribe').set('Authorization', `Bearer ${B.token}`).send(INSCRICAO);
    expect(deB.status).toBe(201);

    const linhas = await db('push_subscriptions').where('endpoint', ENDPOINT).select('company_id', 'user_id');
    expect(linhas).toEqual([{ company_id: B.companyId, user_id: B.userId }]);
  });

  it('inscrever de novo na mesma empresa não duplica', async () => {
    const deB = await request(app).post('/api/notifications/subscribe').set('Authorization', `Bearer ${B.token}`).send(INSCRICAO);
    expect(deB.status).toBe(201);
    expect(await db('push_subscriptions').where('endpoint', ENDPOINT).count({ n: '*' })).toEqual([{ n: '1' }]);
  });

  it('sem empresa a função não apaga nada', async () => {
    const comoApp = await conexaoComoUsuarioDoApp();
    try {
      const { rows } = await comoApp.raw('select app_liberar_endpoint_push(?) as apagadas', [ENDPOINT]);
      expect(rows[0].apagadas).toBe(0);
    } finally {
      await comoApp.destroy();
    }
    const linhas = await db('push_subscriptions').where('endpoint', ENDPOINT).pluck('company_id');
    expect(linhas).toEqual([B.companyId]);
  });

  it('a função é segura', async () => {
    const { rows } = await db.raw(
      `select p.prosecdef, p.proconfig, p.provolatile,
              has_function_privilege('public', p.oid, 'EXECUTE') as publico,
              has_function_privilege('vidracaria_app', p.oid, 'EXECUTE') as app
       from pg_proc p where p.oid = ?::regprocedure`,
      [migracao.FUNCAO_LIBERAR_ENDPOINT_PUSH],
    );
    expect(rows[0]).toEqual({
      prosecdef: true,
      proconfig: ['search_path=public, pg_temp'],
      provolatile: 'v',
      publico: false,
      app: true,
    });

    const existe = async (conn: typeof db) =>
      (await conn.raw('select to_regprocedure(?) is not null as existe', [migracao.FUNCAO_LIBERAR_ENDPOINT_PUSH])).rows[0].existe;
    await db
      .transaction(async (trx) => {
        await migracao.down(trx);
        expect(await existe(trx as unknown as typeof db)).toBe(false);
        await migracao.up(trx);
        expect(await existe(trx as unknown as typeof db)).toBe(true);
        throw new Error('desfazer');
      })
      .catch((err) => {
        if (err.message !== 'desfazer') throw err;
      });
  });
});
