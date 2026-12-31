/**
 * Etapa 3b: o que roda sem empresa no contexto continua funcionando com a trava
 * do banco ligada. Os módulos são carregados como o usuário do app
 * (vidracaria_app), para quem a trava vale.
 */
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../__tests__/helpers/appComoUsuarioDoApp';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

function carregarModulos() {
  return {
    imagem: require('../../modules/budgetImages/itemImage.service'),
    alerta: require('../../modules/finance/dueDateAlert.service'),
    senha: require('../senhaFracaDoAdmin'),
    jobs: require('../jobsDaEmpresa'),
    gdpr: require('../../modules/gdpr/gdpr.service'),
  } as Record<string, any>;
}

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

  // Etapa 4: o pedido público é pelo link da empresa, e a função que achava a
  // empresa do cliente saiu (o teste dela também: a regra não existe mais).
  it('o pedido público pelo link grava na empresa do link', async () => {
    const nome = `Pedido com trava ${crypto.randomUUID()}`;
    await m.gdpr.gdprService.criarPedidoPublico(B.companyId, { nome, telefone: '71999990000' });
    const linha = await db('gdpr_requests').where({ contact_name: nome }).first();
    expect(linha.company_id).toBe(B.companyId);
    expect(linha.client_id).toBeNull();
  });
});
