import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const clientType = knex.client.config.client;

  if (clientType === 'pg') {
    // 1. work_orders.budget_id -> budgets.id (RESTRICT)
    await knex.raw(`
      ALTER TABLE work_orders DROP CONSTRAINT IF EXISTS work_orders_budget_id_foreign;
      ALTER TABLE work_orders ADD CONSTRAINT work_orders_budget_id_foreign 
      FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE RESTRICT;
    `);

    // 2. schedule_events.order_id -> work_orders.id (SET NULL) & budget_id -> budgets.id (SET NULL)
    await knex.raw(`
      ALTER TABLE schedule_events DROP CONSTRAINT IF EXISTS schedule_events_order_id_foreign;
      ALTER TABLE schedule_events ADD CONSTRAINT schedule_events_order_id_foreign 
      FOREIGN KEY (order_id) REFERENCES work_orders(id) ON DELETE SET NULL;

      ALTER TABLE schedule_events DROP CONSTRAINT IF EXISTS schedule_events_budget_id_foreign;
      ALTER TABLE schedule_events ADD CONSTRAINT schedule_events_budget_id_foreign 
      FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE SET NULL;
    `);

    // 3. payments.order_id -> work_orders.id (RESTRICT) & budget_id -> budgets.id (SET NULL)
    await knex.raw(`
      ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_order_id_foreign;
      ALTER TABLE payments ADD CONSTRAINT payments_order_id_foreign 
      FOREIGN KEY (order_id) REFERENCES work_orders(id) ON DELETE RESTRICT;

      ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_budget_id_foreign;
      ALTER TABLE payments ADD CONSTRAINT payments_budget_id_foreign 
      FOREIGN KEY (budget_id) REFERENCES budgets(id) ON DELETE SET NULL;
    `);

    // 4. attachments.client_id -> clients.id (CASCADE)
    await knex.raw(`
      ALTER TABLE attachments DROP CONSTRAINT IF EXISTS attachments_client_id_foreign;
      ALTER TABLE attachments ADD CONSTRAINT attachments_client_id_foreign 
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE;
    `);
  }
}

export async function down(knex: Knex): Promise<void> {
  const clientType = knex.client.config.client;

  if (clientType === 'pg') {
    await knex.raw(`
      ALTER TABLE attachments DROP CONSTRAINT IF EXISTS attachments_client_id_foreign;
      ALTER TABLE attachments ADD CONSTRAINT attachments_client_id_foreign 
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL;

      ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_budget_id_foreign;
      ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_order_id_foreign;

      ALTER TABLE schedule_events DROP CONSTRAINT IF EXISTS schedule_events_budget_id_foreign;
      ALTER TABLE schedule_events DROP CONSTRAINT IF EXISTS schedule_events_order_id_foreign;

      ALTER TABLE work_orders DROP CONSTRAINT IF EXISTS work_orders_budget_id_foreign;
    `);
  }
}
