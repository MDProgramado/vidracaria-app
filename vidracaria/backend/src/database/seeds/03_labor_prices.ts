import type { Knex } from "knex";

/**
 * Seed: 13 serviços de mão de obra conforme TABELA DE TEMPLATES, Seção 4.3
 * DB-004: Todos os preços como DECIMAL(10,2)
 */
export async function seed(knex: Knex): Promise<void> {
  await knex("labor_prices").del();

  await knex("labor_prices").insert([
    {
      name: "Instalação de Box",
      charge_type: "POR_M2",
      base_price: 120.0,
    },
    {
      name: "Instalação de Box Canto",
      charge_type: "VALOR_FIXO",
      base_price: 380.0,
    },
    {
      name: "Instalação de Janela",
      charge_type: "POR_M2",
      base_price: 90.0,
    },
    {
      name: "Instalação de Porta",
      charge_type: "VALOR_FIXO",
      base_price: 350.0,
    },
    {
      name: "Instalação de Espelho",
      charge_type: "VALOR_FIXO",
      base_price: 80.0,
    },
    {
      name: "Instalação de Tampo",
      charge_type: "VALOR_FIXO",
      base_price: 60.0,
    },
    {
      name: "Instalação de Sacada",
      charge_type: "POR_M2",
      base_price: 110.0,
    },
    {
      name: "Instalação de Guarda-Corpo",
      charge_type: "POR_METRO_LINEAR",
      base_price: 90.0,
    },
    {
      name: "Instalação de Fachada",
      charge_type: "POR_M2",
      base_price: 150.0,
    },
    {
      name: "Instalação de Divisória",
      charge_type: "POR_METRO_LINEAR",
      base_price: 80.0,
    },
    {
      name: "Instalação de Cobertura",
      charge_type: "POR_M2",
      base_price: 180.0,
    },
    {
      name: "Visita Técnica (Medição)",
      charge_type: "VALOR_FIXO",
      base_price: 50.0,
    },
    {
      name: "Deslocamento Adicional (>20km)",
      charge_type: "POR_UNIDADE",
      base_price: 3.5,
    },
  ]);
}
