import { faker } from '@faker-js/faker';
import db from '../../config/database';

export const createClient = async () => {
  const [client] = await db('clients').insert({
    name: faker.person.fullName(),
    phone: faker.string.numeric(11),
    email: faker.internet.email(),
    billing_street: faker.location.streetAddress(),
    billing_city: faker.location.city(),
    billing_state: 'SP',
    billing_cep: '01000-000',
  }).returning('*');
  return client;
};

export const createTemplate = async () => {
  const [template] = await db('product_templates').insert({
    name: faker.commerce.productName(),
    category: 'JANELA',
    is_active: true
  }).returning('*');
  return template;
};

export const createGlass = async () => {
  const [glass] = await db('glass_prices').insert({
    name: `Vidro ${faker.color.human()}`,
    category: 'Temperado',
    thickness_mm: 8,
    cost_price: 100,
    sell_price: 200,
  }).returning('*');
  return glass;
};

export const createBudget = async (clientId: string, status: string = 'EM_ELABORACAO') => {
  const [budget] = await db('budgets').insert({
    client_id: clientId,
    status: status,
    number: faker.number.int({ min: 1000, max: 99999 }),
    subtotal: faker.number.int({ min: 100, max: 500 }),
    total: faker.number.int({ min: 600, max: 2000 }),
    validity_days: 15
  }).returning('*');
  return budget;
};

