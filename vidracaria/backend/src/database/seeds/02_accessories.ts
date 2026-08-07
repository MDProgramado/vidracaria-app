import type { Knex } from "knex";

/**
 * Seed: 30 acessórios padrão conforme TABELA DE TEMPLATES, Seção 4.2
 * DB-004: Todos os preços como DECIMAL(10,2)
 */
export async function seed(knex: Knex): Promise<void> {
  await knex("accessories").del();

  await knex("accessories").insert([
    // Kits Completos
    {
      name: "Kit Box 2 Folhas",
      category: "Kit Completo",
      unit: "un",
      cost_price: 140.0,
      sell_price: 280.0,
    },
    {
      name: "Kit Box 4 Folhas",
      category: "Kit Completo",
      unit: "un",
      cost_price: 200.0,
      sell_price: 390.0,
    },
    {
      name: "Kit Box Canto",
      category: "Kit Completo",
      unit: "un",
      cost_price: 180.0,
      sell_price: 350.0,
    },
    {
      name: "Kit Janela Correr",
      category: "Kit Completo",
      unit: "un",
      cost_price: 160.0,
      sell_price: 310.0,
    },
    {
      name: "Kit Janela 4 Folhas",
      category: "Kit Completo",
      unit: "un",
      cost_price: 230.0,
      sell_price: 440.0,
    },
    {
      name: "Kit Maxim-Ar",
      category: "Kit Completo",
      unit: "un",
      cost_price: 120.0,
      sell_price: 230.0,
    },
    {
      name: "Kit Porta Correr",
      category: "Kit Completo",
      unit: "un",
      cost_price: 250.0,
      sell_price: 480.0,
    },
    // Puxadores
    {
      name: "Puxador Cromado Box",
      category: "Puxador",
      unit: "un",
      cost_price: 18.0,
      sell_price: 35.0,
    },
    {
      name: "Puxador Alumínio Janela",
      category: "Puxador",
      unit: "un",
      cost_price: 22.0,
      sell_price: 42.0,
    },
    {
      name: "Puxador Porta 60cm",
      category: "Puxador",
      unit: "un",
      cost_price: 45.0,
      sell_price: 85.0,
    },
    // Perfis
    {
      name: "Perfil Inferior Box",
      category: "Perfil",
      unit: "un",
      cost_price: 45.0,
      sell_price: 90.0,
    },
    {
      name: "Perfil Superior Box",
      category: "Perfil",
      unit: "un",
      cost_price: 45.0,
      sell_price: 90.0,
    },
    {
      name: "Trilho Superior Porta",
      category: "Perfil",
      unit: "m",
      cost_price: 35.0,
      sell_price: 68.0,
    },
    {
      name: "Perfil U Base GC",
      category: "Perfil",
      unit: "m",
      cost_price: 28.0,
      sell_price: 55.0,
    },
    {
      name: "Cantoneira Alumínio",
      category: "Perfil",
      unit: "un",
      cost_price: 22.0,
      sell_price: 45.0,
    },
    // Vedações
    {
      name: "Vedação Fina Box",
      category: "Vedação",
      unit: "m",
      cost_price: 4.0,
      sell_price: 8.0,
    },
    {
      name: "Vedação Escova Janela",
      category: "Vedação",
      unit: "m",
      cost_price: 5.0,
      sell_price: 10.0,
    },
    {
      name: "Vedação Borracha Porta",
      category: "Vedação",
      unit: "m",
      cost_price: 6.0,
      sell_price: 12.0,
    },
    {
      name: "Borracha EPDM Fachada",
      category: "Vedação",
      unit: "m",
      cost_price: 8.0,
      sell_price: 16.0,
    },
    // Roldanas
    {
      name: "Roldana Box Simples",
      category: "Roldana",
      unit: "un",
      cost_price: 12.0,
      sell_price: 25.0,
    },
    {
      name: "Roldana Box Canto",
      category: "Roldana",
      unit: "un",
      cost_price: 15.0,
      sell_price: 30.0,
    },
    {
      name: "Roldana Janela",
      category: "Roldana",
      unit: "un",
      cost_price: 10.0,
      sell_price: 20.0,
    },
    {
      name: "Roldana Porta",
      category: "Roldana",
      unit: "un",
      cost_price: 20.0,
      sell_price: 40.0,
    },
    // Fechaduras
    {
      name: "Fechadura Porta Vidro",
      category: "Fechadura",
      unit: "un",
      cost_price: 60.0,
      sell_price: 115.0,
    },
    {
      name: "Fechadura Janela",
      category: "Fechadura",
      unit: "un",
      cost_price: 35.0,
      sell_price: 68.0,
    },
    // Silicones
    {
      name: "Silicone Transparente",
      category: "Silicone",
      unit: "un",
      cost_price: 12.0,
      sell_price: 22.0,
    },
    {
      name: "Silicone Estrutural",
      category: "Silicone",
      unit: "un",
      cost_price: 25.0,
      sell_price: 48.0,
    },
    // Parafusos e Buchas
    {
      name: "Parafuso de Fixação",
      category: "Parafuso",
      unit: "un",
      cost_price: 0.5,
      sell_price: 1.2,
    },
    {
      name: "Bucha Plástica",
      category: "Bucha",
      unit: "un",
      cost_price: 0.2,
      sell_price: 0.5,
    },
    {
      name: "Bucha Química",
      category: "Bucha",
      unit: "un",
      cost_price: 3.0,
      sell_price: 6.5,
    },
    // Suportes e Molduras
    {
      name: "Suporte Fixação Espelho",
      category: "Suporte",
      unit: "un",
      cost_price: 5.0,
      sell_price: 10.0,
    },
    {
      name: "Moldura Alumínio",
      category: "Moldura",
      unit: "m",
      cost_price: 15.0,
      sell_price: 30.0,
    },
    {
      name: "Borda Biselada",
      category: "Acabamento",
      unit: "m",
      cost_price: 25.0,
      sell_price: 50.0,
    },
  ]);
}
