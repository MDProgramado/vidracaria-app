import type { Knex } from "knex";
import { MAO_DE_OBRA } from "../data/tabelaPrecosSalvador";
import { naEmpresaModelo } from "../data/empresaModelo";

/**
 * Seed: mão de obra com preços de Salvador/BA (ver src/database/data/tabelaPrecosSalvador.ts).
 * DB-004: Todos os preços como DECIMAL(10,2)
 */
export async function seed(knex: Knex): Promise<void> {
  await knex("labor_prices").del();

  await knex("labor_prices").insert(naEmpresaModelo(
    MAO_DE_OBRA.map(({ name, charge_type, base_price }) => ({ name, charge_type, base_price }))
  ));
}
