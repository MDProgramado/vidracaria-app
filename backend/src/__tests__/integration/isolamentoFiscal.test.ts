/**
 * Etapa 2c2: a configuração fiscal e as notas ficam na empresa de quem está
 * logado (seção 9 do desenho). B não lê a configuração de A (com o caminho
 * do certificado e a senha), não vê nem emite nem cancela nota no que é de A.
 */
import crypto from 'node:crypto';
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const configCompleta = {
  regime_tributario: 'SIMPLES',
  ambiente: 'homologacao',
  natureza_operacao: 'Venda da Empresa A',
  cfop_default: '5102',
  ncm_vidro: '70071900',
};

describe('isolamento fiscal entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let osA: string;
  let nA: string;

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A do fiscal');
    B = await criarEmpresaDeTeste('Empresa B do fiscal');
    const [{ id: ajustesA }] = await db('company_settings')
      .insert({ company_id: A.companyId, name: 'Empresa A do fiscal', cnpj: '11.222.333/0001-81' })
      .returning('id');
    await db('fiscal_config').insert({
      company_id: A.companyId,
      company_settings_id: ajustesA,
      ...configCompleta,
      certificado_digital_path: 'certs/a.pfx',
      certificado_password: 'senha-de-teste-a',
    });
    const [{ id: clienteA }] = await db('clients')
      .insert({
        company_id: A.companyId,
        name: 'Cliente Fiscal A',
        phone: `71${crypto.randomInt(10_000_000, 99_999_999)}`,
        cpf_cnpj: '123.456.789-09',
      })
      .returning('id');
    const [{ id: oA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 998101, status: 'APROVADO_OS_GERADA', total: 500 })
      .returning('id');
    [{ id: osA }] = await db('work_orders')
      .insert({ company_id: A.companyId, budget_id: oA, number: 998101, status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO' })
      .returning('id');
    [{ id: nA }] = await db('fiscal_invoices')
      .insert({ company_id: A.companyId, order_id: osA, invoice_type: 'NFS-e', status: 'PENDENTE', valor_total: 500 })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('A vê a própria configuração e as próprias notas', async () => {
    const config = await comoA(request(app).get('/api/fiscal/config'));
    expect(config.status).toBe(200);
    expect(config.body.config.natureza_operacao).toBe('Venda da Empresa A');
    expect(config.body.validation.isValid).toBe(true);

    const notas = await comoA(request(app).get('/api/fiscal/invoices'));
    expect(notas.status).toBe(200);
    expect(notas.body.map((n: { id: string }) => n.id)).toContain(nA);
  });

  it('B não vê a configuração nem as notas de A', async () => {
    const config = await comoB(request(app).get('/api/fiscal/config'));
    expect(config.status).toBe(200);
    expect(config.body.config).toBeNull();
    const corpo = JSON.stringify(config.body);
    expect(corpo).not.toContain('Venda da Empresa A');
    expect(corpo).not.toContain('certs/a.pfx');

    const validacao = await comoB(request(app).get('/api/fiscal/config/validation'));
    expect(validacao.status).toBe(200);
    expect(validacao.body.isValid).toBe(false);

    const notas = await comoB(request(app).get('/api/fiscal/invoices'));
    expect(notas.status).toBe(200);
    expect(notas.body.map((n: { id: string }) => n.id)).not.toContain(nA);
  });

  it('B não emite nem cancela nota no que é de A', async () => {
    const emitir = await comoB(request(app).post('/api/fiscal/invoices').send({ order_id: osA, invoice_type: 'NFS-e' }));
    expect(emitir.status).toBe(404);
    const cancelar = await comoB(request(app).delete(`/api/fiscal/invoices/${nA}`));
    expect(cancelar.status).toBe(404);

    const nota = await db('fiscal_invoices').where('id', nA).first();
    expect(nota.status).toBe('PENDENTE');
    expect(nota.deleted_at).toBeNull();
    expect(await db('fiscal_invoices').where('order_id', osA)).toHaveLength(1);
  });

  it('configuração de B fica em B', async () => {
    const antesA = await db('fiscal_config').where('company_id', A.companyId).first();

    const res = await comoB(
      request(app)
        .put('/api/fiscal/config')
        .send({ ...configCompleta, natureza_operacao: 'Venda da Empresa B' }),
    );
    expect(res.status).toBe(200);

    const depoisA = await db('fiscal_config').where('company_id', A.companyId).first();
    expect(depoisA).toEqual(antesA);
    const deB = await db('fiscal_config').where('company_id', B.companyId).first();
    expect(deB).toBeDefined();
    expect(deB.natureza_operacao).toBe('Venda da Empresa B');

    const configA = await comoA(request(app).get('/api/fiscal/config'));
    expect(configA.body.config.natureza_operacao).toBe('Venda da Empresa A');
  });
});
