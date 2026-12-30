/**
 * Etapa 3b: o que roda sem empresa no contexto continua funcionando com a trava
 * do banco ligada. Os módulos são carregados como o usuário do app
 * (vidracaria_app), para quem a trava vale.
 */
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import db from '../../config/database';
import * as migracao from '../../database/migrations/20261230_funcao_empresa_do_cliente';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../__tests__/helpers/appComoUsuarioDoApp';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */
function carregarModulos() {
  return {
    imagem: require('../../modules/budgetImages/itemImage.service'),
    alerta: require('../../modules/finance/dueDateAlert.service'),
    senha: require('../senhaFracaDoAdmin'),
    jobs: require('../jobsDaEmpresa'),
    gdpr: require('../../modules/gdpr/gdpr.service'),
  } as Record<string, any>;
}
/* eslint-enable @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any */

const NUMERO = { A: 996301, B: 996302 };

async function criarDadosDaEmpresa(empresa: Empresa, numero: number, telefone: string) {
  const [{ id: clienteId }] = await db('clients')
    .insert({ company_id: empresa.companyId, name: `Cliente ${numero}`, phone: telefone })
    .returning('id');
  const [{ id: orcamentoId }] = await db('budgets')
    .insert({ company_id: empresa.companyId, client_id: clienteId, number: numero, status: 'APROVADO_OS_GERADA', total: 500 })
    .returning('id');
  const [{ id: itemId }] = await db('budget_items')
    .insert({
      company_id: empresa.companyId,
      budget_id: orcamentoId,
      item_type: 'VIDRO',
      description: 'Item preso em gerando',
      quantity: 1,
      unit: 'm2',
      unit_price: 100,
      total_price: 100,
      image_gen_status: 'gerando',
      image_gen_started_at: new Date(Date.now() - 60 * 60 * 1000),
    })
    .returning('id');
  await db('work_orders').insert({
    company_id: empresa.companyId,
    budget_id: orcamentoId,
    number: numero,
    status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
    due_date: new Date(Date.now() - 86_400_000),
  });
  return { clienteId, itemId };
}

describe('o que roda sem empresa, com a trava ligada (etapa 3b)', () => {
  let A: Empresa;
  let B: Empresa;
  let dadosA: { clienteId: string; itemId: string };
  let dadosB: { clienteId: string; itemId: string };
  let m: ReturnType<typeof carregarModulos>;
  let fechar: () => Promise<void>;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A sem contexto');
    B = await criarEmpresaDeTeste('Empresa B sem contexto');
    dadosA = await criarDadosDaEmpresa(A, NUMERO.A, '71955562001');
    dadosB = await criarDadosDaEmpresa(B, NUMERO.B, '71955562002');
    await db('users').where({ id: A.userId }).update({ password_hash: await bcrypt.hash('admin123', 4) });
    const carregado = await carregarComoUsuarioDoApp(carregarModulos);
    m = carregado.modulo;
    fechar = carregado.fechar;
  });

  afterAll(async () => {
    await fechar?.();
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('a varredura de imagens presas roda em todas as empresas', async () => {
    expect(await m.imagem.recoverStaleGenerating()).toBeGreaterThanOrEqual(2);
    const itens = await db('budget_items').whereIn('id', [dadosA.itemId, dadosB.itemId]).pluck('image_gen_status');
    expect(itens).toEqual(['erro_geracao', 'erro_geracao']);
  });

  it('o alerta de vencimento avisa cada empresa', async () => {
    await m.alerta.runDueDateAlerts();
    for (const [empresa, numero] of [[A, NUMERO.A], [B, NUMERO.B]] as const) {
      const avisos = await db('notifications')
        .where({ company_id: empresa.companyId })
        .where('message', 'like', `%OS #${numero}%`)
        .where('title', 'like', '%Atrasada%');
      expect({ numero, avisos: avisos.length }).toEqual({ numero, avisos: 1 });
    }
  });

  it('o aviso de senha fraca enxerga o admin de cada empresa', async () => {
    expect(await m.senha.avisarSenhaFracaDoAdmin()).toBeGreaterThanOrEqual(1);
  });

  it('uma empresa com erro não impede as outras', async () => {
    const vistas: string[] = [];
    await expect(
      m.jobs.paraCadaEmpresa('teste', async (companyId: string) => {
        if (companyId === A.companyId) throw new Error('falha de propósito');
        vistas.push(companyId);
      }),
    ).resolves.toBeUndefined();
    expect(vistas).toContain(B.companyId);
    expect(vistas).not.toContain(A.companyId);
  });

  it('o pedido público de exclusão acha a empresa do cliente', async () => {
    const pedido = await m.gdpr.gdprService.requestDeletion(dadosB.clienteId);
    expect(pedido.company_id).toBe(B.companyId);
    await expect(m.gdpr.gdprService.requestDeletion(crypto.randomUUID())).rejects.toThrow('Cliente não encontrado');
  });

  it('a função da empresa do cliente é segura', async () => {
    const { rows } = await db.raw(
      `select p.prosecdef, p.proconfig,
              has_function_privilege('public', p.oid, 'EXECUTE') as publico,
              has_function_privilege('vidracaria_app', p.oid, 'EXECUTE') as app
       from pg_proc p where p.oid = ?::regprocedure`,
      [migracao.FUNCAO_EMPRESA_DO_CLIENTE],
    );
    expect(rows[0]).toEqual({ prosecdef: true, proconfig: ['search_path=public, pg_temp'], publico: false, app: true });

    const existe = async (conn: typeof db) =>
      (await conn.raw(`select to_regprocedure(?) is not null as existe`, [migracao.FUNCAO_EMPRESA_DO_CLIENTE])).rows[0].existe;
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
