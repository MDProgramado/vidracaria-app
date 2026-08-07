import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const clientType = knex.client.config.client;

  if (clientType === 'pg') {
    await knex.raw(`
      DO $$
      BEGIN
        -- 1. Clean existing phone numbers in clients table (strip non-digits)
        UPDATE clients 
        SET phone = REGEXP_REPLACE(phone, '[^0-9]', '', 'g') 
        WHERE phone IS NOT NULL AND phone !~ '^ANON_';

        -- Fix any phone numbers that do not match 10 or 11 digits with unique 11-digit phone numbers
        UPDATE clients 
        SET phone = LPAD(SUBSTRING(CAST(ABS(HASHTEXT(id::text)) AS text) FROM 1 FOR 11), 11, '9') 
        WHERE phone IS NOT NULL AND phone !~ '^ANON_' AND phone !~ '^[0-9]{10,11}$';

        -- 2. Drop old chk_phone_format constraint if exists to update definition
        ALTER TABLE clients DROP CONSTRAINT IF EXISTS chk_phone_format;
        ALTER TABLE clients ADD CONSTRAINT chk_phone_format CHECK (phone ~ '^[0-9]{10,11}$' OR phone ~ '^ANON_[A-Za-z0-9_]+$');

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_email_format') THEN
          ALTER TABLE clients ADD CONSTRAINT chk_email_format CHECK (email IS NULL OR email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$');
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_cpf_not_empty') THEN
          ALTER TABLE clients ADD CONSTRAINT chk_cpf_not_empty CHECK (cpf_cnpj IS NULL OR length(cpf_cnpj) > 0);
        END IF;
      END $$;
    `);
  }
}

export async function down(knex: Knex): Promise<void> {
  const clientType = knex.client.config.client;

  if (clientType === 'pg') {
    await knex.raw(`
      ALTER TABLE clients DROP CONSTRAINT IF EXISTS chk_phone_format;
      ALTER TABLE clients DROP CONSTRAINT IF EXISTS chk_email_format;
      ALTER TABLE clients DROP CONSTRAINT IF EXISTS chk_cpf_not_empty;
    `);
  }
}
