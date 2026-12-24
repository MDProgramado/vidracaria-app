import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const exists = await knex.schema.hasTable('push_subscriptions');
  if (!exists) {
    await knex.schema.createTable('push_subscriptions', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('user_id').nullable();
      table.text('endpoint').notNullable().unique();
      table.text('p256dh').notNullable();
      table.text('auth').notNullable();
      table.text('user_agent').nullable();
      table.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('push_subscriptions');
}
