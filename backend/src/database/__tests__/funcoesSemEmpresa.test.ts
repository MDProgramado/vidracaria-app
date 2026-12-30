/**
 * Etapa 3a: funções do banco para o que roda antes de existir empresa
 * (login, renovação do token, e-mail único). Seções 7.5 e 11 do desenho.
 */
import crypto from 'node:crypto';
import { Knex } from 'knex';
import db from '../../config/database';
import * as migration from '../migrations/20261230_funcoes_sem_empresa';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';
import { conexaoComoUsuarioDoApp } from '../../__tests__/helpers/usuarioDoApp';

class Desfazer extends Error {}

async function emTransacaoDesfeita(fn: (trx: Knex.Transaction) => Promise<void>): Promise<void> {
  await db
    .transaction(async (trx) => {
      await fn(trx);
      throw new Desfazer();
    })
    .catch((err) => {
      if (!(err instanceof Desfazer)) throw err;
    });
}

async function funcoesExistentes(conn: Knex | Knex.Transaction): Promise<string[]> {
  const { rows } = await conn.raw(
    `select p.oid::regprocedure::text as assinatura from pg_proc p
     where p.proname in ('app_usuario_para_login', 'app_usuario_por_id', 'app_email_em_uso')
     order by 1`,
  );
  return rows.map((r: { assinatura: string }) => r.assinatura);
}

let app: Knex;
let empresa: { companyId: string; userId: string };
let email: string;

describe('funções sem empresa (etapa 3a)', () => {
  beforeAll(async () => {
    app = await conexaoComoUsuarioDoApp();
    empresa = await criarEmpresaDeTeste('Empresa A das funções');
    email = (await db('users').where({ id: empresa.userId }).first('email')).email;
  });

  afterAll(async () => {
    await app.destroy();
    await apagarEmpresaDeTeste(empresa.companyId);
  });

  it('login acha o usuário pelo e-mail, sem empresa no contexto', async () => {
    const { rows } = await app.raw('SELECT * FROM app_usuario_para_login(?)', [email]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: empresa.userId, email, role: 'ADMIN', company_id: empresa.companyId });
    expect(rows[0].password_hash).toEqual(expect.any(String));
    expect(rows[0].password_hash.length).toBeGreaterThan(0);
  });

  it('renovação acha o usuário pelo id e não devolve a senha', async () => {
    const { rows } = await app.raw('SELECT * FROM app_usuario_por_id(?)', [empresa.userId]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: empresa.userId, company_id: empresa.companyId });
    expect(Object.keys(rows[0])).not.toContain('password_hash');
  });

  it('usuário apagado não entra', async () => {
    await db('users').where({ id: empresa.userId }).update({ deleted_at: db.fn.now() });
    try {
      const login = await app.raw('SELECT * FROM app_usuario_para_login(?)', [email]);
      expect(login.rows).toHaveLength(0);
      const renovacao = await app.raw('SELECT * FROM app_usuario_por_id(?)', [empresa.userId]);
      expect(renovacao.rows).toHaveLength(0);
    } finally {
      await db('users').where({ id: empresa.userId }).update({ deleted_at: null });
    }
  });

  it('e-mail em uso vale no sistema todo', async () => {
    const emUso = async (e: string, exceto: string | null) =>
      (await app.raw('SELECT app_email_em_uso(?, ?::uuid) AS r', [e, exceto])).rows[0].r;
    expect(await emUso(email, null)).toBe(true);
    expect(await emUso(email, empresa.userId)).toBe(false);
    expect(await emUso(`novo-${crypto.randomUUID()}@teste.local`, null)).toBe(false);
  });

  it('as funções são seguras', async () => {
    for (const assinatura of migration.FUNCOES_SEM_EMPRESA) {
      const { rows } = await db.raw(
        `select p.prosecdef, p.proconfig,
                has_function_privilege('public', p.oid, 'EXECUTE') as publico,
                has_function_privilege('vidracaria_app', p.oid, 'EXECUTE') as app
         from pg_proc p where p.oid = ?::regprocedure`,
        [assinatura],
      );
      expect({ assinatura, ...rows[0] }).toEqual({
        assinatura,
        prosecdef: true,
        proconfig: ['search_path=public, pg_temp'],
        publico: false,
        app: true,
      });
    }
  });

  it('a migration volta e vai de novo', async () => {
    await emTransacaoDesfeita(async (trx) => {
      await migration.down(trx);
      expect(await funcoesExistentes(trx)).toEqual([]);

      await migration.up(trx);
      expect(await funcoesExistentes(trx)).toEqual([...migration.FUNCOES_SEM_EMPRESA].sort());
      // O up dá o EXECUTE ao usuário do app quando ele existe.
      for (const assinatura of migration.FUNCOES_SEM_EMPRESA) {
        const { rows } = await trx.raw(
          `select has_function_privilege('vidracaria_app', ?::regprocedure, 'EXECUTE') as app`,
          [assinatura],
        );
        expect({ assinatura, app: rows[0].app }).toEqual({ assinatura, app: true });
      }
    });
  });
});
