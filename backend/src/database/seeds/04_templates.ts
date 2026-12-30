import type { Knex } from "knex";
import { naEmpresaModelo } from "../data/empresaModelo";

/**
 * Seed: 14 templates de produto com seus itens
 * Conforme TABELA DE TEMPLATES DE PRODUTO (TP-001 a TP-014)
 *
 * Cada template referencia glass_prices, accessories e labor_prices
 * pelo nome. Os IDs são resolvidos em runtime via subqueries.
 */
export async function seed(knex: Knex): Promise<void> {
  await knex("template_items").del();
  await knex("product_templates").del();

  // ---------------------------------------------------
  // Funções auxiliares para resolver IDs por nome
  // ---------------------------------------------------
  async function glassId(name: string): Promise<string> {
    const row = await knex("glass_prices").where({ name }).first("id");
    if (!row) throw new Error(`Vidro não encontrado: ${name}`);
    return row.id;
  }

  async function accessoryId(name: string): Promise<string> {
    const row = await knex("accessories").where({ name }).first("id");
    if (!row) throw new Error(`Acessório não encontrado: ${name}`);
    return row.id;
  }

  async function laborId(name: string): Promise<string> {
    const row = await knex("labor_prices").where({ name }).first("id");
    if (!row) throw new Error(`Mão de obra não encontrada: ${name}`);
    return row.id;
  }

  // ---------------------------------------------------
  // Função auxiliar para criar template + itens
  // ---------------------------------------------------
  interface TemplateItemInput {
    item_type: "VIDRO" | "ACESSORIO" | "MAO_DE_OBRA";
    product_name: string;
    quantity_type: "FIXO" | "METRO_LINEAR" | "METRO_QUADRADO" | "POR_FOLHA";
    quantity_value: number;
    is_required: boolean;
    sort_order: number;
  }

  async function createTemplate(
    name: string,
    category: string,
    defaultGlassName: string,
    glassEditable: boolean,
    items: TemplateItemInput[]
  ): Promise<void> {
    const defaultGlass = await glassId(defaultGlassName);

    const [template] = await knex("product_templates")
      .insert(naEmpresaModelo({
        name,
        category,
        default_glass_id: defaultGlass,
        glass_editable: glassEditable,
        is_active: true,
      }))
      .returning("id");

    const templateId = template.id;

    for (const item of items) {
      let productId: string | null = null;

      if (item.item_type === "VIDRO") {
        productId = defaultGlass;
      } else if (item.item_type === "ACESSORIO") {
        productId = await accessoryId(item.product_name);
      } else if (item.item_type === "MAO_DE_OBRA") {
        productId = await laborId(item.product_name);
      }

      await knex("template_items").insert(naEmpresaModelo({
        template_id: templateId,
        item_type: item.item_type,
        product_id: productId,
        quantity_type: item.quantity_type,
        quantity_value: item.quantity_value,
        is_required: item.is_required,
        sort_order: item.sort_order,
      }));
    }
  }

  // ============================================
  // TP-001: Box de Correr 2 Folhas
  // ============================================
  await createTemplate(
    "Box de Correr 2 Folhas",
    "BOX",
    "Temperado Incolor 8mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 8mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Box 2 Folhas", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Puxador Cromado Box", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Box", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 4 },
    ]
  );

  // ============================================
  // TP-002: Box de Correr 4 Folhas
  // ============================================
  await createTemplate(
    "Box de Correr 4 Folhas",
    "BOX",
    "Temperado Incolor 8mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 8mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Box 4 Folhas", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Puxador Cromado Box", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Perfil Inferior Box", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Perfil Superior Box", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Vedação Fina Box", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 6 },
      { item_type: "ACESSORIO", product_name: "Roldana Box Simples", quantity_type: "FIXO", quantity_value: 8, is_required: true, sort_order: 7 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 8 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "FIXO", quantity_value: 16, is_required: false, sort_order: 9 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Box", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 10 },
    ]
  );

  // ============================================
  // TP-003: Box de Canto 2 Folhas
  // ============================================
  await createTemplate(
    "Box de Canto 2 Folhas",
    "BOX",
    "Temperado Incolor 8mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 8mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Box Canto", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Puxador Cromado Box", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Vedação Fina Box", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Roldana Box Canto", quantity_type: "FIXO", quantity_value: 4, is_required: true, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 6 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "FIXO", quantity_value: 12, is_required: false, sort_order: 7 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Box Canto", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 8 },
    ]
  );

  // ============================================
  // TP-004: Janela de Correr 2 Folhas
  // ============================================
  await createTemplate(
    "Janela de Correr 2 Folhas",
    "JANELA",
    "Temperado Incolor 6mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 6mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Janela Correr", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Cantoneira Alumínio", quantity_type: "FIXO", quantity_value: 2, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Puxador Alumínio Janela", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Vedação Escova Janela", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Roldana Janela", quantity_type: "FIXO", quantity_value: 4, is_required: true, sort_order: 6 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 7 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "FIXO", quantity_value: 10, is_required: false, sort_order: 8 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Janela", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 9 },
    ]
  );

  // ============================================
  // TP-005: Janela de Correr 4 Folhas
  // ============================================
  await createTemplate(
    "Janela de Correr 4 Folhas",
    "JANELA",
    "Temperado Incolor 6mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 6mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Janela 4 Folhas", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Cantoneira Alumínio", quantity_type: "FIXO", quantity_value: 4, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Puxador Alumínio Janela", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Vedação Escova Janela", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Roldana Janela", quantity_type: "FIXO", quantity_value: 8, is_required: true, sort_order: 6 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "FIXO", quantity_value: 2, is_required: false, sort_order: 7 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "FIXO", quantity_value: 20, is_required: false, sort_order: 8 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Janela", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 9 },
    ]
  );

  // ============================================
  // TP-006: Janela de Abrir 1 Folha (Maxim-Ar)
  // ============================================
  await createTemplate(
    "Janela de Abrir 1 Folha",
    "JANELA",
    "Temperado Incolor 6mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 6mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Maxim-Ar", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Fechadura Janela", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Vedação Borracha Porta", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "FIXO", quantity_value: 8, is_required: false, sort_order: 6 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Janela", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 7 },
    ]
  );

  // ============================================
  // TP-007: Porta de Correr Vidro 1 Folha
  // ============================================
  await createTemplate(
    "Porta de Correr Vidro 1 Folha",
    "PORTA",
    "Temperado Incolor 10mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 10mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Porta Correr", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Fechadura Porta Vidro", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Puxador Porta 60cm", quantity_type: "FIXO", quantity_value: 1, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Trilho Superior Porta", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Vedação Borracha Porta", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 6 },
      { item_type: "ACESSORIO", product_name: "Roldana Porta", quantity_type: "FIXO", quantity_value: 2, is_required: true, sort_order: 7 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "FIXO", quantity_value: 12, is_required: false, sort_order: 8 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Porta", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 9 },
    ]
  );

  // ============================================
  // TP-008: Espelho com Moldura
  // ============================================
  await createTemplate(
    "Espelho com Moldura",
    "ESPELHO",
    "Espelho Cristal 4mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Espelho Cristal 4mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Moldura Alumínio", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: false, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Suporte Fixação Espelho", quantity_type: "FIXO", quantity_value: 4, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Bucha Plástica", quantity_type: "FIXO", quantity_value: 4, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 5 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Espelho", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 6 },
    ]
  );

  // ============================================
  // TP-009: Tampo de Mesa Vidro
  // ============================================
  await createTemplate(
    "Tampo de Mesa Vidro",
    "TAMPO_MESA",
    "Temperado Incolor 8mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 8mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Borda Biselada", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: false, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Suporte Fixação Espelho", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 3 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Tampo", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 4 },
    ]
  );

  // ============================================
  // TP-010: Envidraçamento de Sacada
  // ============================================
  await createTemplate(
    "Envidraçamento de Sacada",
    "SACADA",
    "Temperado Incolor 8mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 8mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Kit Box 2 Folhas", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 2 }, // Kit Sacada Retrátil → usando Kit Box 2F como substituto
      { item_type: "ACESSORIO", product_name: "Vedação Fina Box", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Vedação Escova Janela", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Fechadura Janela", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: false, sort_order: 6 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Sacada", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 7 },
    ]
  );

  // ============================================
  // TP-011: Guarda-Corpo de Vidro
  // ============================================
  await createTemplate(
    "Guarda-Corpo de Vidro",
    "GUARDA_CORPO",
    "Laminado Incolor 10mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Laminado Incolor 10mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Perfil U Base GC", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Vedação Borracha Porta", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Bucha Química", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 5 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Guarda-Corpo", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: false, sort_order: 6 },
    ]
  );

  // ============================================
  // TP-012: Fachada de Vidro Comercial
  // ============================================
  await createTemplate(
    "Fachada de Vidro Comercial",
    "FACHADA",
    "Temperado Incolor 10mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 10mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Cantoneira Alumínio", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Borracha EPDM Fachada", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Silicone Estrutural", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "POR_FOLHA", quantity_value: 8, is_required: true, sort_order: 5 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Fachada", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 6 },
    ]
  );

  // ============================================
  // TP-013: Divisória de Vidro
  // ============================================
  await createTemplate(
    "Divisória de Vidro",
    "DIVISORIA",
    "Temperado Incolor 8mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Temperado Incolor 8mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Perfil U Base GC", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Perfil Superior Box", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Vedação Borracha Porta", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Parafuso de Fixação", quantity_type: "FIXO", quantity_value: 8, is_required: true, sort_order: 5 },
      { item_type: "ACESSORIO", product_name: "Silicone Transparente", quantity_type: "FIXO", quantity_value: 1, is_required: false, sort_order: 6 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Divisória", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: false, sort_order: 7 },
    ]
  );

  // ============================================
  // TP-014: Cobertura/Telhado de Vidro
  // ============================================
  await createTemplate(
    "Cobertura/Telhado de Vidro",
    "COBERTURA",
    "Laminado Incolor 8mm",
    true,
    [
      { item_type: "VIDRO", product_name: "Laminado Incolor 8mm", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: true, sort_order: 1 },
      { item_type: "ACESSORIO", product_name: "Cantoneira Alumínio", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: true, sort_order: 2 },
      { item_type: "ACESSORIO", product_name: "Vedação Borracha Porta", quantity_type: "METRO_LINEAR", quantity_value: 2, is_required: true, sort_order: 3 },
      { item_type: "ACESSORIO", product_name: "Silicone Estrutural", quantity_type: "POR_FOLHA", quantity_value: 1, is_required: true, sort_order: 4 },
      { item_type: "ACESSORIO", product_name: "Trilho Superior Porta", quantity_type: "METRO_LINEAR", quantity_value: 1, is_required: false, sort_order: 5 },
      { item_type: "MAO_DE_OBRA", product_name: "Instalação de Cobertura", quantity_type: "METRO_QUADRADO", quantity_value: 1, is_required: false, sort_order: 6 },
    ]
  );
}
