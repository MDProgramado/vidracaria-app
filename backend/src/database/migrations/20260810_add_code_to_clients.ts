import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const hasCode = await knex.schema.hasColumn('clients', 'code');
  if (!hasCode) {
    await knex.schema.alterTable('clients', (table) => {
      table.integer('code').nullable().unique();
    });

    const isPg = knex.client.config.client === 'pg';
    if (isPg) {
      await knex.raw('CREATE SEQUENCE IF NOT EXISTS client_code_seq START 1');
      await knex.raw(`
        UPDATE clients 
        SET code = sub.seq 
        FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY created_at ASC) as seq FROM clients) sub 
        WHERE clients.id = sub.id
      `);
      // Update sequence next value
      await knex.raw(`
        SELECT setval('client_code_seq', COALESCE((SELECT MAX(code) FROM clients), 0) + 1, false)
      `);
    } else {
      // Fallback para SQLite/Dev
      const clients = await knex('clients').orderBy('created_at', 'asc').select('id');
      for (let i = 0; i < clients.length; i++) {
        await knex('clients').where('id', clients[i].id).update({ code: i + 1 });
      }
    }
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasCode = await knex.schema.hasColumn('clients', 'code');
  if (hasCode) {
    await knex.schema.alterTable('clients', (table) => {
      table.dropColumn('code');
    });
    const isPg = knex.client.config.client === 'pg';
    if (isPg) {
      await knex.raw('DROP SEQUENCE IF EXISTS client_code_seq');
    }
  }
}
