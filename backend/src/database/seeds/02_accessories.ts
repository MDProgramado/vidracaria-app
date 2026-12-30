import type { Knex } from "knex";
import { ACESSORIOS } from "../data/tabelaPrecosSalvador";
import { naEmpresaModelo } from "../data/empresaModelo";

/**
 * Seed: acessórios com preços de Salvador/BA (ver src/database/data/tabelaPrecosSalvador.ts).
 * DB-004: Todos os preços como DECIMAL(10,2)
 */
export async function seed(knex: Knex): Promise<void> {
  await knex("accessories").del();

  await knex("accessories").insert(naEmpresaModelo(
    ACESSORIOS.map(({ name, category, unit, cost_price, sell_price }) => ({
      name,
      category,
      unit,
      cost_price,
      sell_price,
    }))
  ));
}
