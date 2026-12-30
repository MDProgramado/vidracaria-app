import db from '../../../config/database';
import { configService } from '../config.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

describe('Budget Examples (Exemplos de Sucesso) API', () => {
  let createdId: string;

  beforeAll(async () => {
    const exists = await db.schema.hasTable('budget_examples');
    if (!exists) {
      await db.schema.createTable('budget_examples', (table) => {
        table.uuid('id').primary().defaultTo(db.raw('gen_random_uuid()'));
        table.string('name', 255).notNullable();
        table.text('description').nullable();
        table.uuid('template_id').nullable();
        table.decimal('default_width', 8, 2).nullable();
        table.decimal('default_height', 8, 2).nullable();
        table.uuid('default_glass_id').nullable();
        table.string('payment_condition', 100).defaultTo('50/50');
        table.decimal('estimated_price', 10, 2).defaultTo(0);
        table.timestamp('created_at').defaultTo(db.fn.now());
        table.timestamp('updated_at').defaultTo(db.fn.now());
        table.timestamp('deleted_at').nullable();
      });
    }
  });

  itNaEmpresa('should create a budget example', async () => {
    const example = await configService.createBudgetExample({
      name: 'Box Banheiro Teste',
      description: 'Box Correr 4F 200x200',
      default_width: 200,
      default_height: 200,
      payment_condition: '50/50',
      estimated_price: 2500
    });

    expect(example).toHaveProperty('id');
    expect(example.name).toBe('Box Banheiro Teste');
    createdId = example.id;
  });

  itNaEmpresa('should list budget examples', async () => {
    const examples = await configService.getBudgetExamples();
    expect(Array.isArray(examples)).toBe(true);
    expect(examples.some(e => e.id === createdId)).toBe(true);
  });

  itNaEmpresa('should get budget example by id', async () => {
    const example = await configService.getBudgetExampleById(createdId);
    expect(example).not.toBeNull();
    expect(example?.id).toBe(createdId);
  });

  itNaEmpresa('should delete budget example', async () => {
    const res = await configService.deleteBudgetExample(createdId);
    expect(res.success).toBe(true);

    const check = await configService.getBudgetExampleById(createdId);
    expect(check).toBeNull();
  });
});
