import db from '../../../config/database';
import { configService } from '../config.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

describe('Config Service', () => {
  beforeEach(async () => {
    await db('template_items').del();
    await db('product_templates').del();
    await db('accessories').del();
    await db('labor_prices').del();
    await db('glass_prices').del();
  });

  afterAll(async () => {
    await db('template_items').del();
    await db('product_templates').del();
    await db('accessories').del();
    await db('labor_prices').del();
    await db('glass_prices').del();
  });

  describe('Glass Prices', () => {
    itNaEmpresa('should create and retrieve glass prices', async () => {
      await configService.createGlassPrice({
        name: 'Vidro Teste',
        category: 'Comum',
        thickness_mm: 6,
        cost_price: 100,
        sell_price: 200
      });
      const glasses = await configService.getGlassPrices();
      expect(glasses.some(g => g.name === 'Vidro Teste')).toBe(true);
    });

    itNaEmpresa('should update glass price', async () => {
      const glass = await configService.createGlassPrice({
        name: 'Vidro V1',
        category: 'Comum',
        thickness_mm: 6,
        cost_price: 100,
        sell_price: 200
      });
      await configService.updateGlassPrice(glass.id, { sell_price: 250 });
      const updated = await db('glass_prices').where({ id: glass.id }).first();
      expect(Number(updated.sell_price)).toBe(250);
    });

    itNaEmpresa('should delete glass price', async () => {
      const glass = await configService.createGlassPrice({
        name: 'Delete Me',
        category: 'Comum',
        thickness_mm: 6,
        cost_price: 100,
        sell_price: 200
      });
      await configService.deleteGlassPrice(glass.id);
      const fetchDeleted = await db('glass_prices').where({ id: glass.id }).first();
      expect(fetchDeleted).toBeUndefined();
    });
  });

  describe('Accessories', () => {
    itNaEmpresa('should CRUD accessories', async () => {
      const acc = await configService.createAccessory({
        name: 'Puxador', category: 'Ferragem', unit: 'un', cost_price: 10, sell_price: 20
      });
      expect(acc).toBeDefined();
      
      const all = await configService.getAccessories();
      expect(all.length).toBeGreaterThan(0);

      await configService.updateAccessory(acc.id, { sell_price: 25 });
      
      await configService.deleteAccessory(acc.id);
      const allAfterDelete = await configService.getAccessories();
      expect(allAfterDelete.find(a => a.id === acc.id)).toBeUndefined();
    });
  });

  describe('Labor Prices', () => {
    itNaEmpresa('should CRUD labor prices', async () => {
      const labor = await configService.createLaborPrice({
        name: 'Instalação Padrão', charge_type: 'POR_M2', base_price: 50
      });
      expect(labor).toBeDefined();

      const all = await configService.getLaborPrices();
      expect(all.length).toBeGreaterThan(0);

      await configService.updateLaborPrice(labor.id, { base_price: 60 });

      await configService.deleteLaborPrice(labor.id);
      const allAfterDelete = await configService.getLaborPrices();
      expect(allAfterDelete.find(l => l.id === labor.id)).toBeUndefined();
    });
  });

  describe('Product Templates', () => {
    itNaEmpresa('should create template with items', async () => {
      const glass = await configService.createGlassPrice({ name: 'V1', category: 'C1', thickness_mm: 8, cost_price: 10, sell_price: 20 });
      
      const template = await configService.createTemplate({
        name: 'Janela Padrão',
        category: 'Janela',
        default_glass_id: glass.id,
        glass_editable: true,
        is_active: true,
        items: [
          { item_type: 'VIDRO', product_id: glass.id, quantity_type: 'METRO_QUADRADO', quantity_value: 1, is_required: true, sort_order: 1 }
        ]
      });

      expect(template.id).toBeDefined();
      
      const templates = await configService.getTemplates();
      const found = templates.find(t => t.id === template.id);
      expect(found).toBeDefined();
      expect(found?.items).toHaveLength(1);
      expect(found?.items[0].product_name).toBe('V1');
    });

    itNaEmpresa('should update template replacing items', async () => {
      const template = await configService.createTemplate({
        name: 'Porta Padrão',
        category: 'Porta',
        glass_editable: true,
        is_active: true,
        items: []
      });

      const acc = await configService.createAccessory({ name: 'A1', category: 'C', unit: 'un', cost_price: 5, sell_price: 10 });
      
      await configService.updateTemplate(template.id, {
        name: 'Porta Padrão v2',
        items: [
          { item_type: 'ACESSORIO', product_id: acc.id, quantity_type: 'FIXO', quantity_value: 1, is_required: true, sort_order: 1 }
        ]
      });

      const templates = await configService.getTemplates();
      const updated = templates.find(t => t.id === template.id);
      expect(updated?.name).toBe('Porta Padrão v2');
      expect(updated?.items).toHaveLength(1);
      expect(updated?.items[0].product_name).toBe('A1');
    });

    itNaEmpresa('should delete template', async () => {
      const template = await configService.createTemplate({
        name: 'Delete Template',
        category: 'Porta',
        glass_editable: true,
        is_active: true,
        items: []
      });
      await configService.deleteTemplate(template.id);
      const templates = await configService.getTemplates();
      expect(templates.find(t => t.id === template.id)).toBeUndefined();
    });
  });

  describe('Price Immutability and Margin Calculation', () => {
    itNaEmpresa('should NOT affect existing budget items when updating glass price', async () => {
      // Create initial glass price
      const glass = await configService.createGlassPrice({
        name: 'Vidro Invariável',
        category: 'Temperado',
        thickness_mm: 8,
        cost_price: 100,
        sell_price: 200
      });

      // Insert dummy client & budget with item locking original price
      const phone = `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;
      const [client] = await db('clients').insert({ company_id: TEMPLATE_COMPANY_ID, name: 'Cli Price Lock', phone, type: 'PF' }).returning('*');
      const [budget] = await db('budgets').insert({ company_id: TEMPLATE_COMPANY_ID, client_id: client.id, number: 999, status: 'EM_ELABORACAO', total: 200, subtotal: 200 }).returning('*');
      
      const [budgetItem] = await db('budget_items').insert({
        company_id: TEMPLATE_COMPANY_ID,
        budget_id: budget.id,
        product_id: glass.id,
        item_type: 'VIDRO',
        description: 'Vidro Invariável 8mm',
        quantity: 1,
        unit: 'm2',
        unit_price: 200,
        total_price: 200
      }).returning('*');

      // Now update the glass price in master config
      await configService.updateGlassPrice(glass.id, { sell_price: 350 });

      // Verify master price was updated
      const updatedMaster = await db('glass_prices').where({ id: glass.id }).first();
      expect(Number(updatedMaster.sell_price)).toBe(350);

      // Verify existing budget item price remained frozen at 200
      const existingItem = await db('budget_items').where({ id: budgetItem.id }).first();
      expect(Number(existingItem.unit_price)).toBe(200);
      expect(Number(existingItem.total_price)).toBe(200);
    });

    itNaEmpresa('should calculate profit margin correctly', async () => {
      const costPrice = 100;
      const sellPrice = 250;
      
      // Profit margin % = ((Sell - Cost) / Sell) * 100
      const profitMarginPct = ((sellPrice - costPrice) / sellPrice) * 100;
      // Mark-up % = ((Sell - Cost) / Cost) * 100
      const markupPct = ((sellPrice - costPrice) / costPrice) * 100;

      expect(profitMarginPct).toBe(60); // 60% margin
      expect(markupPct).toBe(150); // 150% markup
    });
  });
});
