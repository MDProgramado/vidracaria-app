import type { Knex } from 'knex';

/**
 * POR_FOLHA = número de folhas x quantidade_valor (TABELA DE TEMPLATES, 1.2:
 * "Puxadores (1 por folha)").
 *
 * Os seeds gravavam no quantidade_valor o TOTAL de puxadores (2 no box de
 * 2 folhas, 4 no de 4 folhas). Com a fórmula aplicada corretamente, isso daria
 * 4 e 16 puxadores. Esta migration troca para 1 apenas os itens POR_FOLHA cujo
 * valor é igual ao número de folhas escrito no nome do modelo. Itens editados
 * pelo usuário com outro valor não mudam.
 */
// Passadas como parâmetro: o knex.raw trataria o "?" de "folhas?" como placeholder.
const HAS_FOLHAS = '[0-9]+\\s*folhas?';
const FOLHAS_NUMBER = '(?i)([0-9]+)\\s*folhas?';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    UPDATE template_items ti
       SET quantity_value = 1
      FROM product_templates pt
     WHERE ti.template_id = pt.id
       AND ti.quantity_type = 'POR_FOLHA'
       AND pt.name ~* ?
       AND ti.quantity_value = substring(pt.name from ?)::numeric
       AND ti.quantity_value > 1
  `, [HAS_FOLHAS, FOLHAS_NUMBER]);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`
    UPDATE template_items ti
       SET quantity_value = substring(pt.name from ?)::numeric
      FROM product_templates pt
     WHERE ti.template_id = pt.id
       AND ti.quantity_type = 'POR_FOLHA'
       AND pt.name ~* ?
       AND ti.quantity_value = 1
       AND substring(pt.name from ?)::numeric > 1
  `, [FOLHAS_NUMBER, HAS_FOLHAS, FOLHAS_NUMBER]);
}
