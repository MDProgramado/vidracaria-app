/**
 * Etapa 2b: o upload de arquivo de tamanho real (foto de celular) não pode
 * perder a empresa do contexto. O multer chama o próximo passo a partir do
 * stream da requisição; sem cuidado, isso roda fora do contexto e o
 * scoped() falha com "Requisição sem empresa no contexto".
 */
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

// 1 MB: grande o bastante para o corpo chegar em pedaços, depois do login.
const ARQUIVO_1MB = Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'),
  Buffer.alloc(1_000_000),
]);

function apagarArquivo(url?: string | null) {
  if (!url || !url.startsWith('/uploads/')) return;
  const caminho = path.join(process.cwd(), 'uploads', path.basename(url));
  if (fs.existsSync(caminho)) fs.unlinkSync(caminho);
}

describe('upload grande mantém a empresa do contexto', () => {
  let A: Empresa;
  let B: Empresa;
  let clienteA: string;
  let itemA: string;
  const arquivosGravados: string[] = [];

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A do upload');
    B = await criarEmpresaDeTeste('Empresa B do upload');
    [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente do Upload A', phone: '71933330001' })
      .returning('id');
    const [{ id: orcamentoA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 992001, status: 'EM_ELABORACAO', total: 100 })
      .returning('id');
    [{ id: itemA }] = await db('budget_items')
      .insert({
        company_id: A.companyId,
        budget_id: orcamentoA,
        item_type: 'VIDRO',
        description: 'Janela do upload A',
        quantity: 1,
        unit: 'M2',
        unit_price: 100,
        total_price: 100,
      })
      .returning('id');
  });

  afterAll(async () => {
    arquivosGravados.forEach(apagarArquivo);
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('foto de 1 MB no próprio item é aceita', async () => {
    const res = await comoA(request(app).post(`/api/budget-items/${itemA}/photo`)).attach(
      'file',
      ARQUIVO_1MB,
      { filename: 'ambiente.png', contentType: 'image/png' }
    );
    if (res.body?.base_photo_url) arquivosGravados.push(res.body.base_photo_url);
    expect(res.status).toBe(200);
    expect(res.body.base_photo_url).toMatch(/^\/uploads\//);
  });

  it('anexo de 1 MB no próprio cliente é aceito', async () => {
    const res = await comoA(request(app).post(`/api/clients/${clienteA}/attachments`)).attach(
      'file',
      ARQUIVO_1MB,
      { filename: 'planta.png', contentType: 'image/png' }
    );
    if (res.body?.file_url) arquivosGravados.push(res.body.file_url);
    expect(res.status).toBe(201);
    expect(res.body.company_id).toBe(A.companyId);
  });

  it('foto de 1 MB de B no item de A: 404', async () => {
    const res = await comoB(request(app).post(`/api/budget-items/${itemA}/photo`)).attach(
      'file',
      ARQUIVO_1MB,
      { filename: 'ambiente.png', contentType: 'image/png' }
    );
    expect(res.status).toBe(404);
  });

  it('anexo de 1 MB de B no cliente de A: 404 e nada gravado', async () => {
    const antes = await db('attachments').where('client_id', clienteA).count('* as n').first();
    const res = await comoB(request(app).post(`/api/clients/${clienteA}/attachments`)).attach(
      'file',
      ARQUIVO_1MB,
      { filename: 'planta.png', contentType: 'image/png' }
    );
    expect(res.status).toBe(404);
    const depois = await db('attachments').where('client_id', clienteA).count('* as n').first();
    expect(Number(depois?.n)).toBe(Number(antes?.n));
  });
});
