import type { Knex } from "knex";
import { VIDROS } from "../data/tabelaPrecosSalvador";
import { naEmpresaModelo } from "../data/empresaModelo";

/**
 * Seed: vidros com preços de Salvador/BA (ver src/database/data/tabelaPrecosSalvador.ts).
 * DB-004: Todos os preços como DECIMAL(10,2)
 */
export async function seed(knex: Knex): Promise<void> {
  await knex("glass_prices").del();

  await knex("glass_prices").insert(naEmpresaModelo(
    VIDROS.map(({ name, category, thickness_mm, cost_price, sell_price }) => ({
      name,
      category,
      thickness_mm,
      cost_price,
      sell_price,
    }))
  ));
}
