import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const clientType = knex.client.config.client;

  if (clientType === 'pg') {
    await knex.raw(`
      -- Clean existing phone numbers in clients table (strip non-digits)
      UPDATE clients 
      SET phone = REGEXP_REPLACE(phone, '[^0-9]', '', 'g') 
      WHERE phone IS NOT NULL AND phone !~ '^ANON_';

      UPDATE clients 
      SET phone = LPAD(SUBSTRING(CAST(ABS(HASHTEXT(id::text)) AS text) FROM 1 FOR 11), 11, '9') 
      WHERE phone IS NOT NULL AND phone !~ '^ANON_' AND phone !~ '^[0-9]{10,11}$';

      ALTER TABLE clients DROP CONSTRAINT IF EXISTS chk_phone_format;
      ALTER TABLE clients ADD CONSTRAINT chk_phone_format CHECK (phone ~ '^[0-9]{10,11}$' OR phone ~ '^ANON_[A-Za-z0-9_]+$');
    `);
  }
}

export async function down(knex: Knex): Promise<void> {
  const clientType = knex.client.config.client;

  if (clientType === 'pg') {
    await knex.raw(`
      ALTER TABLE clients DROP CONSTRAINT IF EXISTS chk_phone_format;
      ALTER TABLE clients ADD CONSTRAINT chk_phone_format CHECK (phone ~ '^[0-9]{10,11}$');
    `);
  }
}
