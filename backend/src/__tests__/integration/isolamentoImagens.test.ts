/**
 * Etapa 2b: a empresa B não vê nem mexe nas fotos de referência da A, nem
 * na imagem dos itens dos orçamentos da A (seção 9 do desenho: 404, não 403).
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';
import { IMAGE_STATUS } from '../../modules/budgetImages/itemImage.service';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

// PNG de 1x1 pixel: basta para o upload passar pelo multer.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

describe('isolamento de imagens entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let fA: string;
  let oA: string;
  let iA: string;

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A das imagens');
    B = await criarEmpresaDeTeste('Empresa B das imagens');
    [{ id: fA }] = await db('reference_photos')
      .insert({
        company_id: A.companyId,
        photo_url: '/uploads/foto-da-empresa-a.png',
        category: 'BOX',
        description: 'Foto da empresa A',
      })
      .returning('id');
    const [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente das Imagens A', phone: '71922220001' })
      .returning('id');
    [{ id: oA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 991001, status: 'EM_ELABORACAO', total: 100 })
      .returning('id');
    [{ id: iA }] = await db('budget_items')
      .insert({
        company_id: A.companyId,
        budget_id: oA,
        item_type: 'VIDRO',
        description: 'Box do orçamento A',
        quantity: 1,
        unit: 'M2',
        unit_price: 100,
        total_price: 100,
        image_gen_status: IMAGE_STATUS.PENDENTE_APROVACAO,
        generated_image_url: '/uploads/gerada-a.png',
      })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('fotos de referência de A não aparecem nem mudam para B', async () => {
    const lista = await comoB(request(app).get('/api/reference-photos'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((f: any) => f.id)).not.toContain(fA);

    const put = await comoB(request(app).put(`/api/reference-photos/${fA}`)).send({ description: 'Invasor' });
    expect(put.status).toBe(404);

    const del = await comoB(request(app).delete(`/api/reference-photos/${fA}`));
    expect(del.status).toBe(404);

    const foto = await db('reference_photos').where('id', fA).first();
    expect(foto).toBeDefined();
    expect(foto.description).toBe('Foto da empresa A');
  });

  it('imagem do item de A: 404', async () => {
    const status = await comoB(request(app).get(`/api/budget-items/${iA}/image-status`));
    expect(status.status).toBe(404);

    const aprova = await comoB(request(app).post(`/api/budget-items/${iA}/image/approve`));
    expect(aprova.status).toBe(404);

    const descarta = await comoB(request(app).post(`/api/budget-items/${iA}/image/reject`));
    expect(descarta.status).toBe(404);

    const foto = await comoB(request(app).post(`/api/budget-items/${iA}/photo`)).attach(
      'file',
      PNG_1X1,
      { filename: 'ambiente.png', contentType: 'image/png' }
    );
    expect(foto.status).toBe(404);

    const item = await db('budget_items').where('id', iA).first();
    expect(item.image_gen_status).toBe(IMAGE_STATUS.PENDENTE_APROVACAO);
    expect(item.generated_image_url).toBe('/uploads/gerada-a.png');
    expect(item.base_photo_url).toBeNull();
  });

  it('pendências do orçamento de A: 404', async () => {
    const res = await comoB(request(app).get(`/api/budgets/${oA}/image-pendings`));
    expect(res.status).toBe(404);
  });
});
