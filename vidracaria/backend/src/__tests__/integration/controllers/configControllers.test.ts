import request from 'supertest';
import app from '../../../app';

describe('Config Controller HTTP endpoints complete test', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };
  let createdGlassId: string;
  let createdAccessoryId: string;
  let createdLaborId: string;
  let createdTemplateId: string;

  it('Glass Prices API - GET, POST, PUT, DELETE', async () => {
    const resGet = await request(app).get('/api/config/glass-prices').set(authHeader);
    expect(resGet.status).toBe(200);

    const resPost = await request(app)
      .post('/api/config/glass-prices')
      .set(authHeader)
      .send({
        name: 'Vidro Temperado Incolor 8mm Unit Test',
        category: 'Temperado',
        thickness_mm: 8,
        cost_price: 120,
        sell_price: 220
      });
    expect(resPost.status).toBe(201);
    createdGlassId = resPost.body.id;

    const resPut = await request(app)
      .put(`/api/config/glass-prices/${createdGlassId}`)
      .set(authHeader)
      .send({
        name: 'Vidro Temperado Incolor 8mm Updated',
        category: 'Temperado',
        thickness_mm: 8,
        cost_price: 125,
        sell_price: 230
      });
    expect(resPut.status).toBe(200);

    const resDel = await request(app)
      .delete(`/api/config/glass-prices/${createdGlassId}`)
      .set(authHeader);
    expect(resDel.status).toBe(204);
  });

  it('Accessories API - GET, POST, PUT, DELETE', async () => {
    const resGet = await request(app).get('/api/config/accessories').set(authHeader);
    expect(resGet.status).toBe(200);

    const resPost = await request(app)
      .post('/api/config/accessories')
      .set(authHeader)
      .send({
        name: 'Fechadura Bate-fecha Unit Test',
        category: 'Ferragens',
        unit: 'un',
        cost_price: 25,
        sell_price: 50
      });
    expect(resPost.status).toBe(201);
    createdAccessoryId = resPost.body.id;

    const resPut = await request(app)
      .put(`/api/config/accessories/${createdAccessoryId}`)
      .set(authHeader)
      .send({
        name: 'Fechadura Bate-fecha Updated',
        category: 'Ferragens',
        unit: 'un',
        cost_price: 30,
        sell_price: 55
      });
    expect(resPut.status).toBe(200);

    const resDel = await request(app)
      .delete(`/api/config/accessories/${createdAccessoryId}`)
      .set(authHeader);
    expect(resDel.status).toBe(204);
  });

  it('Labor Prices API - GET, POST, PUT, DELETE', async () => {
    const resGet = await request(app).get('/api/config/labor-prices').set(authHeader);
    expect(resGet.status).toBe(200);

    const resPost = await request(app)
      .post('/api/config/labor-prices')
      .set(authHeader)
      .send({
        name: 'Instalação Box Padrao',
        charge_type: 'VALOR_FIXO',
        base_price: 150
      });
    expect(resPost.status).toBe(201);
    createdLaborId = resPost.body.id;

    const resPut = await request(app)
      .put(`/api/config/labor-prices/${createdLaborId}`)
      .set(authHeader)
      .send({
        name: 'Instalação Box Padrao Updated',
        charge_type: 'VALOR_FIXO',
        base_price: 160
      });
    expect(resPut.status).toBe(200);

    const resDel = await request(app)
      .delete(`/api/config/labor-prices/${createdLaborId}`)
      .set(authHeader);
    expect(resDel.status).toBe(204);
  });

  it('Product Templates API - GET, POST, PUT, DELETE', async () => {
    const resGet = await request(app).get('/api/config/templates').set(authHeader);
    expect(resGet.status).toBe(200);

    const resPost = await request(app)
      .post('/api/config/templates')
      .set(authHeader)
      .send({
        name: 'Box de Correr 2 Folhas Test',
        category: 'Box',
        glass_editable: true,
        is_active: true
      });
    expect(resPost.status).toBe(201);
    createdTemplateId = resPost.body.id;

    const resPut = await request(app)
      .put(`/api/config/templates/${createdTemplateId}`)
      .set(authHeader)
      .send({
        name: 'Box de Correr 2 Folhas Updated',
        category: 'Box',
        glass_editable: true,
        is_active: true
      });
    expect(resPut.status).toBe(200);

    const resDel = await request(app)
      .delete(`/api/config/templates/${createdTemplateId}`)
      .set(authHeader);
    expect(resDel.status).toBe(204);
  });

  it('Company Settings API - GET & PUT', async () => {
    const resGet = await request(app).get('/api/config/company').set(authHeader);
    expect(resGet.status).toBe(200);

    const resPut = await request(app).put('/api/config/company').set(authHeader).send({
      name: 'Vidraçaria Modelo LTDA',
      cnpj: '12.345.678/0001-90',
      phone: '11999998888',
      email: 'contato@modelo.com'
    });
    expect(resPut.status).toBe(200);
  });

  it('System Parameters API - GET & PUT', async () => {
    const resGet = await request(app).get('/api/config/parameters').set(authHeader);
    expect(resGet.status).toBe(200);

    const resPut = await request(app).put('/api/config/parameters').set(authHeader).send({
      default_validity_days: 15,
      default_discount_limit: 10
    });
    expect(resPut.status).toBe(200);
  });
});
