/**
 * Etapa 2d2: a IA de cada empresa aprende e busca só no que é dela
 * (seções 7.5 e 9 do desenho). B não acha na busca, não aprende, não dá
 * feedback e não usa os exemplos do que é de A.
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { runAsCompany } from '../../shared/companyContext';
import { retrieveRelevantDocs } from '../../shared/rag.service';
import { getLearningContext, getErrorStats, recordInteraction } from '../../shared/aiLearning.service';
import * as aiParser from '../../shared/aiParser.service';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const MARCA = 'box banheiro temperado ia isolamento a';

describe('isolamento da IA entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let clienteB: string;
  let orcamentoA: string;
  let itemA: string;
  let itemB: string;
  let logA: string;
  let modeloA: string;
  let vidroA: string;
  let exemploA: string;

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da IA');
    B = await criarEmpresaDeTeste('Empresa B da IA');
    const [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente IA A', phone: '71922220001' })
      .returning('id');
    [{ id: clienteB }] = await db('clients')
      .insert({ company_id: B.companyId, name: 'Cliente IA B', phone: '71922220002' })
      .returning('id');
    [{ id: orcamentoA }] = await db('budgets')
      .insert({
        company_id: A.companyId, client_id: clienteA, number: 980001,
        status: 'EM_ELABORACAO', total: 100, search_text: MARCA,
      })
      .returning('id');
    const [{ id: orcamentoB }] = await db('budgets')
      .insert({ company_id: B.companyId, client_id: clienteB, number: 980002, status: 'EM_ELABORACAO', total: 50 })
      .returning('id');
    const item = (companyId: string, budgetId: string, descricao: string, busca: string | null) => ({
      company_id: companyId, budget_id: budgetId, item_type: 'VIDRO', description: descricao,
      quantity: 1, unit: 'M2', unit_price: 100, total_price: 100, ai_suggested: true, search_text: busca,
    });
    [{ id: itemA }] = await db('budget_items').insert(item(A.companyId, orcamentoA, 'Vidro IA A', MARCA)).returning('id');
    [{ id: itemB }] = await db('budget_items').insert(item(B.companyId, orcamentoB, 'Vidro IA B', null)).returning('id');
    [{ id: logA }] = await db('ai_learning_logs')
      .insert({
        company_id: A.companyId,
        interaction_text: MARCA,
        search_text: MARCA,
        suggested_prices: JSON.stringify({ vidro_price_per_m2: 100 }),
        final_prices: JSON.stringify({ vidro_price_per_m2: 110 }),
        feedback: 'ACEITO',
        feedback_type: 'accepted',
        error_delta: 10,
        confidence: 'high',
      })
      .returning('id');
    [{ id: vidroA }] = await db('glass_prices')
      .insert({ company_id: A.companyId, name: 'Vidro IA da A', category: 'TEMPERADO', thickness_mm: 8, cost_price: 60, sell_price: 100 })
      .returning('id');
    [{ id: modeloA }] = await db('product_templates')
      .insert({ company_id: A.companyId, name: 'Modelo IA da A box', category: 'BOX', is_active: true, default_glass_id: vidroA })
      .returning('id');
    [{ id: exemploA }] = await db('budget_examples')
      .insert({
        company_id: A.companyId, name: 'Exemplo IA da A', template_id: modeloA,
        default_width: 100, default_height: 120, default_glass_id: vidroA,
      })
      .returning('id');
  });

  afterAll(async () => {
    // Se algo nascer na empresa errada, não fica sobrando no banco.
    await db('budget_examples').where('name', 'like', 'Exemplo B com %').orWhere('name', 'Exemplo da B').del();
    await db('ai_learning_logs').where('interaction_text', 'teste B da IA').del();
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('B não acha nada de A na busca RAG', async () => {
    // O banco de teste tem pg_trgm: a busca roda pelo SQL com similarity.
    const ext = await db.raw("SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'");
    expect(ext.rows).toHaveLength(1);

    const deA = [orcamentoA, itemA, logA, modeloA];
    const deB = await runAsCompany(B.companyId, () => retrieveRelevantDocs(MARCA, 20));
    expect(deB.map((d) => d.metadata.id).filter((id) => deA.includes(id))).toEqual([]);

    const daPropriaA = await runAsCompany(A.companyId, () => retrieveRelevantDocs(MARCA, 20));
    expect(daPropriaA.map((d) => d.metadata.id)).toContain(orcamentoA);
  });

  it('B não aprende com A', async () => {
    const contexto = await runAsCompany(B.companyId, () => getLearningContext());
    expect(contexto.exemplos.filter((e) => e.descricao === MARCA)).toEqual([]);

    const deB = await runAsCompany(B.companyId, () => getErrorStats());
    expect(deB.total_interacoes).toBe(0);
    const deA = await runAsCompany(A.companyId, () => getErrorStats());
    expect(deA.total_interacoes).toBeGreaterThanOrEqual(1);
  });

  it('o catálogo do pedido para a IA é só da empresa', async () => {
    const montar = (aiParser as unknown as { buildCatalogContext?: () => Promise<{ templates: string[]; glasses: string[] }> })
      .buildCatalogContext;
    expect(typeof montar).toBe('function');
    const catalogo = await runAsCompany(B.companyId, () => montar!());
    expect(catalogo.templates.join('\n')).not.toContain('Modelo IA da A');
    expect(catalogo.glasses.join('\n')).not.toContain('Vidro IA da A');
  });

  it('a interação nova fica na empresa', async () => {
    const novo = await runAsCompany(B.companyId, () => recordInteraction({ interactionText: 'teste B da IA' }));
    expect(novo).not.toBeNull();
    const linha = await db('ai_learning_logs').where('id', novo!.id).first();
    expect(linha.company_id).toBe(B.companyId);
  });

  it('B não dá feedback no que é de A', async () => {
    const antes = await db('ai_learning_logs').where('id', logA).first();

    const tudoDeA = await comoB(request(app).post('/api/ai/feedback'))
      .send({ log_id: logA, item_id: itemA, feedback_type: 'adjusted', final_price: 1 });
    expect(tudoDeA.status).toBe(404);

    const logDeA = await comoB(request(app).post('/api/ai/feedback'))
      .send({ log_id: logA, item_id: itemB, feedback_type: 'adjusted', final_price: 1 });
    expect(logDeA.status).toBe(404);

    const depois = await db('ai_learning_logs').where('id', logA).first();
    expect(depois.final_prices).toEqual(antes.final_prices);
    expect(depois.feedback_type).toBe('accepted');
    expect((await db('budget_items').where('id', itemA).first()).ai_suggested).toBe(true);
    expect((await db('budget_items').where('id', itemB).first()).ai_suggested).toBe(true);
  });

  it('B não vê nem usa os exemplos de A', async () => {
    const lista = await comoB(request(app).get('/api/config/examples'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((e: { id: string }) => e.id)).not.toContain(exemploA);

    expect((await comoB(request(app).get(`/api/config/examples/${exemploA}`))).status).toBe(404);
    expect((await comoB(request(app).delete(`/api/config/examples/${exemploA}`))).status).toBe(404);
    expect((await db('budget_examples').where('id', exemploA).first()).deleted_at).toBeNull();

    const orcamentosDeB = await db('budgets').where('company_id', B.companyId).count('id as n').first();
    const parse = await comoB(request(app).post('/api/budgets/parse'))
      .send({ client_id: clienteB, text: 'box para banheiro', example_id: exemploA });
    expect(parse.status).toBe(404);
    expect(await db('budgets').where('company_id', B.companyId).count('id as n').first()).toEqual(orcamentosDeB);
  });

  it('exemplo novo fica na empresa e só aceita modelo e vidro dela', async () => {
    const comModeloDeA = await comoB(request(app).post('/api/config/examples'))
      .send({ name: 'Exemplo B com modelo de A', template_id: modeloA });
    expect(comModeloDeA.status).toBe(404);
    const comVidroDeA = await comoB(request(app).post('/api/config/examples'))
      .send({ name: 'Exemplo B com vidro de A', default_glass_id: vidroA });
    expect(comVidroDeA.status).toBe(404);
    expect(await db('budget_examples').where('name', 'like', 'Exemplo B com %')).toEqual([]);

    const novo = await comoB(request(app).post('/api/config/examples')).send({ name: 'Exemplo da B' });
    expect(novo.status).toBe(201);
    const linha = await db('budget_examples').where('id', novo.body.id).first();
    expect(linha.company_id).toBe(B.companyId);
  });
});
