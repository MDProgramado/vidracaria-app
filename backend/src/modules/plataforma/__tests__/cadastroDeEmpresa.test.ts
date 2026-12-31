/**
 * Etapa 5: cadastrar vidraçaria pelo painel (seção 7.6 do desenho).
 * "Numa transação só, o sistema cria a empresa, a linha de `company_settings`,
 * [...] uma cópia da tabela inicial da empresa modelo [...] e o usuário ADMIN
 * da empresa." "Na cópia, as referências entre tabelas [...] apontam para as
 * cópias novas, não para as da empresa modelo."
 */
import bcrypt from 'bcrypt';
import type { Express } from 'express';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';
import { criarOuTrocarAdmin } from '../../../database/scripts/criarAdminDaPlataforma';
import { apagarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';
import { tabelaInicial } from '../cadastroDeEmpresa';
import { logger } from '../../../shared/logger';

const MODELO = TEMPLATE_COMPANY_ID;
const TABELAS = ['glass_prices', 'accessories', 'labor_prices', 'product_templates', 'template_items', 'budget_examples', 'system_parameters'];
const EMAIL_ADMIN = `cadastro-${Date.now()}@teste.local`;
const SUFIXO = Date.now();

async function contagens(companyId: string): Promise<Record<string, number>> {
  const resultado: Record<string, number> = {};
  for (const tabela of TABELAS) {
    const consulta = db(tabela).where({ company_id: companyId });
    if (tabela !== 'system_parameters') consulta.whereNull('deleted_at');
    const [{ n }] = await consulta.count({ n: '*' });
    resultado[tabela] = Number(n);
  }
  return resultado;
}

describe('cadastrar vidraçaria pelo painel', () => {
  let token: string;
  const criadas: string[] = [];
  const criadosNaModelo: Record<string, string[]> = {};
  let paramDoTeste: string;

  const comPlataforma = () => ({ Authorization: `Bearer ${token}` });
  const cadastrar = (corpo: object, aplicacao: Express = app) =>
    request(aplicacao).post('/api/plataforma/empresas').set(comPlataforma()).send(corpo);
  const dono = (email: string) => ({ nome: 'Dono da Vidraçaria', email });

  async function naModelo(tabela: string, linha: Record<string, unknown>): Promise<string> {
    const [{ id }] = await db(tabela).insert({ ...linha, company_id: MODELO }).returning('id');
    (criadosNaModelo[tabela] ??= []).push(id);
    return id;
  }

  beforeAll(async () => {
    const { senha } = await criarOuTrocarAdmin(EMAIL_ADMIN, 'Admin do cadastro', db);
    token = (await request(app).post('/api/plataforma/login').send({ email: EMAIL_ADMIN, password: senha })).body.token;

    const vidro = await naModelo('glass_prices', { name: 'Vidro 8mm do cadastro', category: 'temperado', thickness_mm: 8, cost_price: 100, sell_price: 180 });
    const vidroApagado = await naModelo('glass_prices', { name: 'Vidro apagado', category: 'comum', thickness_mm: 4, cost_price: 1, sell_price: 2, deleted_at: new Date() });
    const acessorio = await naModelo('accessories', { name: 'Puxador do cadastro', category: 'ferragem', cost_price: 10, sell_price: 20 });
    await naModelo('labor_prices', { name: 'Instalação do cadastro', base_price: 50 });
    const modelo = await naModelo('product_templates', { name: 'Box do cadastro', category: 'box', default_glass_id: vidro });
    await naModelo('template_items', { template_id: modelo, item_type: 'VIDRO', product_id: vidro });
    await naModelo('template_items', { template_id: modelo, item_type: 'ACESSORIO', product_id: acessorio });
    await naModelo('template_items', { template_id: modelo, item_type: 'VIDRO', product_id: vidroApagado });
    await naModelo('budget_examples', { name: 'Exemplo do cadastro', template_id: modelo, default_glass_id: vidroApagado });
    paramDoTeste = `param_do_cadastro_${SUFIXO}`;
    await db('system_parameters').insert({ key: paramDoTeste, value: JSON.stringify({ ok: true }), company_id: MODELO });
  });

  afterAll(async () => {
    for (const id of criadas) await apagarEmpresaDeTeste(id);
    await db('system_parameters').where({ key: paramDoTeste, company_id: MODELO }).del();
    for (const tabela of ['budget_examples', 'template_items', 'product_templates', 'labor_prices', 'accessories', 'glass_prices']) {
      if (criadosNaModelo[tabela]) await db(tabela).whereIn('id', criadosNaModelo[tabela]).del();
    }
    await db('platform_admins').where({ email: EMAIL_ADMIN }).del();
  });

  it('cadastra a empresa com ADMIN e senha temporária', async () => {
    const email = `dono-${SUFIXO}-1@teste.local`;
    const res = await cadastrar({ nome: '  Vidraçaria Nova  ', cnpj: '12.345.678/0001-90', dono: dono(email) });
    expect(res.status).toBe(201);
    criadas.push(res.body.empresa.id);
    expect(res.body.empresa).toEqual({ id: expect.any(String), nome: 'Vidraçaria Nova' });
    expect(res.body.admin.email).toBe(email);
    expect(res.body.admin.senhaTemporaria).toHaveLength(12);

    const empresa = await db('companies').where({ id: res.body.empresa.id }).first();
    expect(empresa).toMatchObject({ name: 'Vidraçaria Nova', cnpj: '12345678000190', status: 'ATIVA', is_template: false });
    const ajustes = await db('company_settings').where({ company_id: empresa.id }).first();
    expect(ajustes).toMatchObject({ name: 'Vidraçaria Nova', cnpj: '12345678000190', owner_name: 'Dono da Vidraçaria' });
    const usuario = await db('users').where({ email }).first();
    expect(usuario).toMatchObject({ company_id: empresa.id, role: 'ADMIN', name: 'Dono da Vidraçaria', must_change_password: true });
    expect(await bcrypt.compare(res.body.admin.senhaTemporaria, usuario.password_hash)).toBe(true);

    const login = await request(app).post('/api/auth/login').send({ email, password: res.body.admin.senhaTemporaria });
    expect(login.status).toBe(200);
  });

  it('copia a tabela inicial com ids novos e a empresa modelo não muda', async () => {
    const modeloAntes = await contagens(MODELO);
    const res = await cadastrar({ nome: 'Vidraçaria da cópia', dono: dono(`dono-${SUFIXO}-2@teste.local`) });
    expect(res.status).toBe(201);
    const nova = res.body.empresa.id as string;
    criadas.push(nova);

    expect(await contagens(MODELO)).toEqual(modeloAntes);
    const copia = await contagens(nova);
    // O item que aponta para o vidro apagado fica de fora; o resto vem igual.
    expect(copia).toEqual({ ...modeloAntes, template_items: modeloAntes.template_items - 1 });

    const meusVidros = await db('glass_prices').where({ company_id: nova }).pluck('id');
    const meusModelos = await db('product_templates').where({ company_id: nova }).pluck('id');
    const meusAcessorios = await db('accessories').where({ company_id: nova }).pluck('id');
    const meusServicos = await db('labor_prices').where({ company_id: nova }).pluck('id');
    const daModelo = await db('glass_prices').where({ company_id: MODELO }).pluck('id');
    expect(meusVidros.some((id) => daModelo.includes(id))).toBe(false);

    const box = await db('product_templates').where({ company_id: nova, name: 'Box do cadastro' }).first();
    expect(meusVidros).toContain(box.default_glass_id);
    const itens = await db('template_items').where({ company_id: nova, template_id: box.id });
    expect(itens).toHaveLength(2);
    expect(await db('system_parameters').where({ company_id: nova, key: paramDoTeste }).first()).toBeDefined();
    const exemplo = await db('budget_examples').where({ company_id: nova, name: 'Exemplo do cadastro' }).first();
    expect(exemplo.template_id).toBe(box.id);
    expect(exemplo.default_glass_id).toBeNull();
  });

  it('nenhuma referência da cópia aponta para fora da empresa nova', async () => {
    const res = await cadastrar({ nome: 'Vidraçaria das referências', dono: dono(`dono-${SUFIXO}-3@teste.local`) });
    const nova = res.body.empresa.id as string;
    criadas.push(nova);
    const ids = async (tabela: string) => db(tabela).where({ company_id: nova }).pluck('id');
    const vidros = await ids('glass_prices');
    const produtos = [...vidros, ...(await ids('accessories')), ...(await ids('labor_prices'))];
    const modelos = await ids('product_templates');
    for (const item of await db('template_items').where({ company_id: nova })) {
      expect(modelos).toContain(item.template_id);
      if (item.product_id) expect(produtos).toContain(item.product_id);
    }
    for (const m of await db('product_templates').where({ company_id: nova }).whereNotNull('default_glass_id')) {
      expect(vidros).toContain(m.default_glass_id);
    }
    for (const e of await db('budget_examples').where({ company_id: nova })) {
      if (e.template_id) expect(modelos).toContain(e.template_id);
      if (e.default_glass_id) expect(vidros).toContain(e.default_glass_id);
    }
  });

  it('e-mail com maiúsculas e espaços é guardado limpo', async () => {
    const res = await cadastrar({ nome: 'Vidraçaria do e-mail', dono: dono(`  Dono-${SUFIXO}-4@Teste.Local `) });
    expect(res.status).toBe(201);
    criadas.push(res.body.empresa.id);
    expect(res.body.admin.email).toBe(`dono-${SUFIXO}-4@teste.local`);
    expect(await db('users').where({ email: `dono-${SUFIXO}-4@teste.local` }).first()).toBeDefined();
  });

  it('e-mail em uso dá 409 e não cria nada', async () => {
    const antes = await db('companies').count({ n: '*' });
    const res = await cadastrar({ nome: 'Vidraçaria repetida', dono: dono(`DONO-${SUFIXO}-1@teste.local`) });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Este e-mail já está em uso' });
    expect(await db('companies').count({ n: '*' })).toEqual(antes);
  });

  it('CNPJ repetido dá 409', async () => {
    const res = await cadastrar({ nome: 'Outra com o mesmo CNPJ', cnpj: '12345678000190', dono: dono(`dono-${SUFIXO}-5@teste.local`) });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Já existe uma vidraçaria com este CNPJ' });
  });

  it('dados inválidos dão 400', async () => {
    for (const corpo of [
      { nome: 'X', dono: dono(`dono-${SUFIXO}-6@teste.local`) },
      { nome: 'Vidraçaria CNPJ curto', cnpj: '1234567800019', dono: dono(`dono-${SUFIXO}-6@teste.local`) },
      { nome: 'Vidraçaria sem dono' },
      { nome: 'Vidraçaria e-mail ruim', dono: dono('nao-e-email') },
    ]) {
      const res = await cadastrar(corpo);
      expect([corpo.nome, res.status]).toEqual([corpo.nome, 400]);
    }
  });

  it('se a cópia falha no meio, nada fica', async () => {
    const empresasAntes = await db('companies').count({ n: '*' });
    const usuariosAntes = await db('users').count({ n: '*' });
    const falha = new Error('falha no meio');
    const espiao = jest.spyOn(tabelaInicial, 'copiar').mockRejectedValueOnce(falha);
    const log = jest.spyOn(logger, 'error');
    try {
      const res = await cadastrar({ nome: 'Vidraçaria que falha', dono: dono(`dono-${SUFIXO}-7@teste.local`) });
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Erro interno. Tente de novo.' });
      // A tela não mostra a causa, mas o log guarda o erro original.
      expect(log).toHaveBeenCalledWith(expect.any(String), falha);
    } finally {
      espiao.mockRestore();
      log.mockRestore();
    }
    expect(await db('companies').count({ n: '*' })).toEqual(empresasAntes);
    expect(await db('users').count({ n: '*' })).toEqual(usuariosAntes);
  });

  it('a empresa nova aparece na lista com zero orçamentos e 1 usuário', async () => {
    const res = await cadastrar({ nome: 'Vidraçaria da lista', dono: dono(`dono-${SUFIXO}-8@teste.local`) });
    criadas.push(res.body.empresa.id);
    const lista = await request(app).get('/api/plataforma/empresas').set(comPlataforma());
    expect(lista.body.find((e: { id: string }) => e.id === res.body.empresa.id)).toMatchObject({
      nome: 'Vidraçaria da lista', usuarios: 1, orcamentos: 0, ordensDeServico: 0, status: 'ATIVA',
    });
  });

  describe('com a trava ligada', () => {
    let appDoUsuario: Express;
    let fechar: () => Promise<void>;

    beforeAll(async () => {
      const carregado = await carregarComoUsuarioDoApp(() => require('../../../app').default as Express);
      appDoUsuario = carregado.modulo;
      fechar = carregado.fechar;
    });

    afterAll(async () => {
      await fechar();
    });

    it('o cadastro funciona e copia a tabela', async () => {
      const modeloAntes = await contagens(MODELO);
      const res = await cadastrar({ nome: 'Vidraçaria com a trava', dono: dono(`dono-${SUFIXO}-9@teste.local`) }, appDoUsuario);
      expect(res.status).toBe(201);
      criadas.push(res.body.empresa.id);
      expect(await contagens(res.body.empresa.id)).toEqual({ ...modeloAntes, template_items: modeloAntes.template_items - 1 });
    });

    it('e-mail em uso também dá 409', async () => {
      const res = await cadastrar({ nome: 'Vidraçaria repetida', dono: dono(`dono-${SUFIXO}-1@teste.local`) }, appDoUsuario);
      expect(res.status).toBe(409);
    });
  });
});
