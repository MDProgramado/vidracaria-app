import { Knex } from 'knex';
import { encrypt, decrypt, isEncrypted } from '../../shared/encryption';

const BATCH_SIZE = 100;

export async function up(knex: Knex): Promise<void> {
  // 1. Ampliar o tamanho da coluna cpf_cnpj para suportar a string criptografada (hex iv:tag:data)
  const hasClientsTable = await knex.schema.hasTable('clients');
  if (hasClientsTable) {
    await knex.schema.alterTable('clients', (table) => {
      table.string('cpf_cnpj', 255).alter();
    });

    // 2. Criptografar registros existentes em lote (batch)
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const batch = await knex('clients')
        .whereNotNull('cpf_cnpj')
        .where('cpf_cnpj', '!=', '')
        .select('id', 'cpf_cnpj')
        .limit(BATCH_SIZE)
        .offset(offset);

      if (batch.length === 0) {
        hasMore = false;
        break;
      }

      for (const client of batch) {
        if (client.cpf_cnpj && !isEncrypted(client.cpf_cnpj)) {
          const encryptedVal = encrypt(client.cpf_cnpj);
          await knex('clients')
            .where({ id: client.id })
            .update({ cpf_cnpj: encryptedVal });
        }
      }

      offset += BATCH_SIZE;
      if (batch.length < BATCH_SIZE) {
        hasMore = false;
      }
    }
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasClientsTable = await knex.schema.hasTable('clients');
  if (hasClientsTable) {
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const batch = await knex('clients')
        .whereNotNull('cpf_cnpj')
        .where('cpf_cnpj', '!=', '')
        .select('id', 'cpf_cnpj')
        .limit(BATCH_SIZE)
        .offset(offset);

      if (batch.length === 0) {
        hasMore = false;
        break;
      }

      for (const client of batch) {
        if (client.cpf_cnpj && isEncrypted(client.cpf_cnpj)) {
          const decryptedVal = decrypt(client.cpf_cnpj);
          await knex('clients')
            .where({ id: client.id })
            .update({ cpf_cnpj: decryptedVal });
        }
      }

      offset += BATCH_SIZE;
      if (batch.length < BATCH_SIZE) {
        hasMore = false;
      }
    }
  }
}
