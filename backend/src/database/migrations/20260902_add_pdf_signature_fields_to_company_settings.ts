import type { Knex } from 'knex';

// Campos de exibição usados no rodapé/assinatura do orçamento em PDF.
export async function up(knex: Knex): Promise<void> {
  const hasInstagram = await knex.schema.hasColumn('company_settings', 'instagram');
  if (!hasInstagram) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.string('instagram', 255).nullable();
    });
  }

  const hasOwnerName = await knex.schema.hasColumn('company_settings', 'owner_name');
  if (!hasOwnerName) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.string('owner_name', 255).nullable();
    });
  }

  const hasOwnerRole = await knex.schema.hasColumn('company_settings', 'owner_role');
  if (!hasOwnerRole) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.string('owner_role', 255).nullable();
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasInstagram = await knex.schema.hasColumn('company_settings', 'instagram');
  if (hasInstagram) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.dropColumn('instagram');
    });
  }
  const hasOwnerName = await knex.schema.hasColumn('company_settings', 'owner_name');
  if (hasOwnerName) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.dropColumn('owner_name');
    });
  }
  const hasOwnerRole = await knex.schema.hasColumn('company_settings', 'owner_role');
  if (hasOwnerRole) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.dropColumn('owner_role');
    });
  }
}
