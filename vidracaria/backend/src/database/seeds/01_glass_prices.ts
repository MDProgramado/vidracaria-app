import type { Knex } from "knex";

/**
 * Seed: 13 tipos de vidro padrão conforme TABELA DE TEMPLATES, Seção 4.1
 * DB-004: Todos os preços como DECIMAL(10,2)
 */
export async function seed(knex: Knex): Promise<void> {
  await knex("glass_prices").del();

  await knex("glass_prices").insert([
    {
      name: "Comum Incolor 4mm",
      category: "Comum",
      thickness_mm: 4,
      cost_price: 45.0,
      sell_price: 80.0,
    },
    {
      name: "Comum Incolor 6mm",
      category: "Comum",
      thickness_mm: 6,
      cost_price: 65.0,
      sell_price: 110.0,
    },
    {
      name: "Comum Incolor 8mm",
      category: "Comum",
      thickness_mm: 8,
      cost_price: 90.0,
      sell_price: 150.0,
    },
    {
      name: "Temperado Verde 6mm",
      category: "Temperado",
      thickness_mm: 6,
      cost_price: 130.0,
      sell_price: 280.0,
    },
    {
      name: "Temperado Verde 8mm",
      category: "Temperado",
      thickness_mm: 8,
      cost_price: 180.0,
      sell_price: 380.0,
    },
    {
      name: "Temperado Verde 10mm",
      category: "Temperado",
      thickness_mm: 10,
      cost_price: 240.0,
      sell_price: 460.0,
    },
    {
      name: "Temperado Verde 12mm",
      category: "Temperado",
      thickness_mm: 12,
      cost_price: 310.0,
      sell_price: 580.0,
    },
    {
      name: "Laminado Incolor 8mm",
      category: "Laminado",
      thickness_mm: 8,
      cost_price: 220.0,
      sell_price: 420.0,
    },
    {
      name: "Laminado Incolor 10mm",
      category: "Laminado",
      thickness_mm: 10,
      cost_price: 280.0,
      sell_price: 520.0,
    },
    {
      name: "Laminado Incolor 12mm",
      category: "Laminado",
      thickness_mm: 12,
      cost_price: 350.0,
      sell_price: 640.0,
    },
    {
      name: "Duplo/Insulado 6mm",
      category: "Duplo",
      thickness_mm: 6,
      cost_price: 280.0,
      sell_price: 520.0,
    },
    {
      name: "Espelho Cristal 4mm",
      category: "Espelho",
      thickness_mm: 4,
      cost_price: 90.0,
      sell_price: 160.0,
    },
    {
      name: "Serigrafado 8mm",
      category: "Serigrafado",
      thickness_mm: 8,
      cost_price: 250.0,
      sell_price: 480.0,
    },
  ]);
}
