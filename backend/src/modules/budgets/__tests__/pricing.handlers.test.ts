/**
 * Regressão dos cálculos de preço dos itens do orçamento.
 *
 * Cada caso usa registros próprios (nomes únicos) para não depender dos seeds.
 */
import db from '../../../config/database';
import { AccessoryItemHandler } from '../handlers/AccessoryItemHandler';
import { LaborItemHandler } from '../handlers/LaborItemHandler';
import { HandlerContext } from '../handlers/types';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

const tag = `T${Date.now()}`;
const created: { table: string; id: string }[] = [];

async function insert(table: string, row: Record<string, unknown>) {
  const [r] = await db(table).insert({ company_id: TEMPLATE_COMPANY_ID, ...row }).returning('*');
  created.push({ table, id: r.id });
  return r;
}

/** Contexto de uma peça 120x190 (lados já arredondados: 1.20 x 1.90 m). */
function context(overrides: Partial<HandlerContext> = {}): HandlerContext {
  return {
    parsed: { warnings: [], include_labor: true, template_matched: true, width_cm: 120, height_cm: 190 },
    m2: 2.28,
    linear: 6.2,
    widthM: 1.2,
    sumSidesM: 3.1,
    folhas: 2,
    pieces: 1,
    text: '',
    sortOrder: 0,
    ...overrides,
  };
}

describe('Cálculo de preço dos itens', () => {
afterAll(async () => {
  for (const c of created.reverse()) {
    await db(c.table).where('id', c.id).del();
  }
});

describe('LaborItemHandler — tipo de cobrança (charge_type)', () => {
  const handler = new LaborItemHandler();

  itNaEmpresa('cobra POR_M2 pela área (antes saía como valor fixo de 1 unidade)', async () => {
    const labor = await insert('labor_prices', { name: `Inst m2 ${tag}`, charge_type: 'POR_M2', base_price: 120 });
    const item = await handler.process({ item_type: 'MAO_DE_OBRA', product_id: labor.id }, context());
    expect(item).not.toBeNull();
    expect(item!.unit).toBe('m²');
    expect(item!.quantity).toBe(2.28);
    expect(item!.total_price).toBe(273.6);
  });

  itNaEmpresa('cobra POR_METRO_LINEAR pela largura (L) de cada peça', async () => {
    const labor = await insert('labor_prices', { name: `Inst ml ${tag}`, charge_type: 'POR_METRO_LINEAR', base_price: 90 });
    const item = await handler.process(
      { item_type: 'MAO_DE_OBRA', product_id: labor.id },
      context({ widthM: 3, sumSidesM: 4.1, m2: 3.3 })
    );
    expect(item!.unit).toBe('m');
    expect(item!.quantity).toBe(3);
    expect(item!.total_price).toBe(270);
  });

  itNaEmpresa('cobra VALOR_FIXO uma vez por peça', async () => {
    const labor = await insert('labor_prices', { name: `Inst fixo ${tag}`, charge_type: 'VALOR_FIXO', base_price: 350 });
    const one = await handler.process({ item_type: 'MAO_DE_OBRA', product_id: labor.id }, context());
    expect(one!.unit).toBe('fixo');
    expect(one!.total_price).toBe(350);

    const two = await handler.process({ item_type: 'MAO_DE_OBRA', product_id: labor.id }, context({ pieces: 2 }));
    expect(two!.quantity).toBe(2);
    expect(two!.total_price).toBe(700);
  });
});

describe('AccessoryItemHandler — quantidades', () => {
  const handler = new AccessoryItemHandler();

  itNaEmpresa('POR_FOLHA multiplica pelo número de folhas (1 puxador por folha)', async () => {
    const acc = await insert('accessories', { name: `Puxador ${tag}`, category: 'Puxador', unit: 'un', cost_price: 40, sell_price: 100 });
    const tItem = { item_type: 'ACESSORIO', product_id: acc.id, quantity_type: 'POR_FOLHA', quantity_value: '1.00' };

    const box2 = await handler.process(tItem, context({ folhas: 2 }));
    expect(box2!.quantity).toBe(2);

    const box4 = await handler.process(tItem, context({ folhas: 4 }));
    expect(box4!.quantity).toBe(4);
    expect(box4!.total_price).toBe(400);
  });

  itNaEmpresa('METRO_LINEAR usa (L + H) x multiplicador, sem dobrar o perímetro', async () => {
    const acc = await insert('accessories', { name: `Vedacao ${tag}`, category: 'Vedação', unit: 'm', cost_price: 3, sell_price: 8 });
    const tItem = { item_type: 'ACESSORIO', product_id: acc.id, quantity_type: 'METRO_LINEAR', quantity_value: '2.00' };
    // Box 200x190: (2.00 + 1.90) * 2 = 7.8 m (antes: perímetro 7.8 * 2 = 15.6 m)
    const item = await handler.process(tItem, context({ sumSidesM: 3.9, linear: 7.8, m2: 3.8 }));
    expect(item!.quantity).toBe(7.8);
    expect(item!.total_price).toBe(62.4);
  });

  itNaEmpresa('arredonda para cima a quantidade de itens vendidos por unidade', async () => {
    const acc = await insert('accessories', { name: `Parafuso ${tag}`, category: 'Parafuso', unit: 'un', cost_price: 0.5, sell_price: 1.2 });
    const tItem = { item_type: 'ACESSORIO', product_id: acc.id, quantity_type: 'METRO_LINEAR', quantity_value: '2.00' };
    // (3.00 + 1.10) * 2 = 8.2 => 9 parafusos (não 8,2)
    const item = await handler.process(tItem, context({ sumSidesM: 4.1, m2: 3.3 }));
    expect(item!.quantity).toBe(9);
  });

  itNaEmpresa('FIXO é multiplicado pela quantidade de peças', async () => {
    const acc = await insert('accessories', { name: `Kit ${tag}`, category: 'Kit Completo', unit: 'un', cost_price: 150, sell_price: 275 });
    const tItem = { item_type: 'ACESSORIO', product_id: acc.id, quantity_type: 'FIXO', quantity_value: '1.00' };
    const item = await handler.process(tItem, context({ pieces: 2 }));
    expect(item!.quantity).toBe(2);
    expect(item!.total_price).toBe(550);
  });
});
});
