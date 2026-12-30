import db from "../../config/database";
import { scoped, withCompany } from "../../shared/companyScope";
import { 
  GlassPriceDTO, AccessoryDTO, LaborPriceDTO, ProductTemplateDTO, CompanySettingsDTO 
} from "./config.schema";

export class ConfigService {
  // --- GLASS PRICES ---
  async getGlassPrices() {
    return await scoped("glass_prices").orderBy("name", "asc");
  }

  async createGlassPrice(data: GlassPriceDTO) {
    const [inserted] = await db("glass_prices").insert(withCompany(data)).returning("*");
    return inserted;
  }

  async updateGlassPrice(id: string, data: Partial<GlassPriceDTO>) {
    const [updated] = await scoped("glass_prices")
      .where({ id })
      .update({ ...data, updated_at: db.fn.now() })
      .returning("*");
    if (!updated) throw new Error("Preço de vidro não encontrado");
    return updated;
  }

  async deleteGlassPrice(id: string) {
    const count = await scoped("glass_prices").where({ id }).del();
    if (count === 0) throw new Error("Preço de vidro não encontrado");
    return { success: true };
  }

  // --- ACCESSORIES ---
  async getAccessories() {
    return await scoped("accessories").orderBy("name", "asc");
  }

  async createAccessory(data: AccessoryDTO) {
    const [inserted] = await db("accessories").insert(withCompany(data)).returning("*");
    return inserted;
  }

  async updateAccessory(id: string, data: Partial<AccessoryDTO>) {
    const [updated] = await scoped("accessories")
      .where({ id })
      .update({ ...data, updated_at: db.fn.now() })
      .returning("*");
    if (!updated) throw new Error("Acessório não encontrado");
    return updated;
  }

  async deleteAccessory(id: string) {
    const count = await scoped("accessories").where({ id }).del();
    if (count === 0) throw new Error("Acessório não encontrado");
    return { success: true };
  }

  // --- LABOR PRICES ---
  async getLaborPrices() {
    return await scoped("labor_prices").orderBy("name", "asc");
  }

  async createLaborPrice(data: LaborPriceDTO) {
    const [inserted] = await db("labor_prices").insert(withCompany(data)).returning("*");
    return inserted;
  }

  async updateLaborPrice(id: string, data: Partial<LaborPriceDTO>) {
    const [updated] = await scoped("labor_prices")
      .where({ id })
      .update({ ...data, updated_at: db.fn.now() })
      .returning("*");
    if (!updated) throw new Error("Preço de mão de obra não encontrado");
    return updated;
  }

  async deleteLaborPrice(id: string) {
    const count = await scoped("labor_prices").where({ id }).del();
    if (count === 0) throw new Error("Preço de mão de obra não encontrado");
    return { success: true };
  }

  // --- PRODUCT TEMPLATES ---
  async getTemplates() {
    const templates = await scoped("product_templates")
      .leftJoin("glass_prices", "product_templates.default_glass_id", "glass_prices.id")
      .select(
        "product_templates.*",
        "glass_prices.name as default_glass_name"
      )
      .orderBy("product_templates.name", "asc");

    // Fetch items for all templates to avoid N+1 if data is small
    const items = await scoped("template_items").orderBy("sort_order", "asc");

    // We can also join accessories/glass/labor to get the names for items, but let's do simple maps
    const accessories = await scoped("accessories").select("id", "name");
    const glasses = await scoped("glass_prices").select("id", "name");
    const labors = await scoped("labor_prices").select("id", "name");

    const idToName: Record<string, string> = {};
    accessories.forEach(a => idToName[a.id] = a.name);
    glasses.forEach(g => idToName[g.id] = g.name);
    labors.forEach(l => idToName[l.id] = l.name);

    return templates.map(t => {
      const tItems = items.filter(i => i.template_id === t.id).map(i => ({
        ...i,
        product_name: idToName[i.product_id] || "Desconhecido"
      }));
      return { ...t, items: tItems };
    });
  }

  async createTemplate(data: ProductTemplateDTO) {
    const { items, ...templateData } = data;
    const [template] = await db("product_templates").insert(withCompany(templateData)).returning("*");

    if (items && items.length > 0) {
      const itemsToInsert = items.map(i => ({ ...i, template_id: template.id }));
      await db("template_items").insert(withCompany(itemsToInsert));
    }
    
    return template;
  }

  async updateTemplate(id: string, data: Partial<ProductTemplateDTO>) {
    const { items, ...templateData } = data;

    // Confere antes: só com `items`, a troca abaixo mexeria no modelo de outra empresa.
    const template = await scoped("product_templates").where({ id }).first();
    if (!template) throw new Error("Modelo não encontrado");
    
    if (Object.keys(templateData).length > 0) {
      const [updated] = await scoped("product_templates")
        .where({ id })
        .update({ ...templateData, updated_at: db.fn.now() })
        .returning("*");
      if (!updated) throw new Error("Modelo não encontrado");
    }

    if (items) {
      await scoped("template_items").where({ template_id: id }).del();
      if (items.length > 0) {
        const itemsToInsert = items.map(i => ({ ...i, template_id: id }));
        await db("template_items").insert(withCompany(itemsToInsert));
      }
    }

    return { success: true };
  }

  async deleteTemplate(id: string) {
    const count = await scoped("product_templates").where({ id }).del();
    if (count === 0) throw new Error("Modelo não encontrado");
    return { success: true };
  }

  // --- COMPANY SETTINGS ---
  async getCompany() {
    const company = await scoped("company_settings").first();
    return company;
  }

  async updateCompany(data: CompanySettingsDTO) {
    const existing = await scoped("company_settings").first();
    if (existing) {
      const [updated] = await scoped("company_settings")
        .where({ id: existing.id })
        .update({ ...data, updated_at: db.fn.now() })
        .returning("*");
      return updated;
    } else {
      const [inserted] = await db("company_settings").insert(withCompany(data)).returning("*");
      return inserted;
    }
  }

  // --- SYSTEM PARAMETERS ---
  async getParameters() {
    const params = await scoped("system_parameters").select("*");
    const result: Record<string, any> = {};
    for (const p of params) {
      result[p.key] = p.value;
    }
    return result;
  }

  async updateParameters(data: Record<string, any>) {
    // Upsert logic for parameters
    for (const key of Object.keys(data)) {
      const val = data[key];
      const existing = await scoped("system_parameters").where({ key }).first();
      if (existing) {
        await scoped("system_parameters")
          .where({ key })
          .update({ value: JSON.stringify(val), updated_at: db.fn.now() });
      } else {
        await db("system_parameters").insert(withCompany({
          key,
          value: JSON.stringify(val)
        }));
      }
    }
    return { success: true };
  }

  // --- BUDGET EXAMPLES (EXEMPLOS DE SUCESSO) ---
  async getBudgetExamples() {
    const examples = await scoped("budget_examples")
      .leftJoin("product_templates", "budget_examples.template_id", "product_templates.id")
      .leftJoin("glass_prices", "budget_examples.default_glass_id", "glass_prices.id")
      .whereNull("budget_examples.deleted_at")
      .select(
        "budget_examples.*",
        "product_templates.name as template_name",
        "product_templates.category as template_category",
        "glass_prices.name as glass_name",
        "glass_prices.sell_price as glass_sell_price"
      )
      .orderBy("budget_examples.created_at", "desc");

    return examples;
  }

  async getBudgetExampleById(id: string) {
    const example = await scoped("budget_examples")
      .leftJoin("product_templates", "budget_examples.template_id", "product_templates.id")
      .leftJoin("glass_prices", "budget_examples.default_glass_id", "glass_prices.id")
      .where("budget_examples.id", id)
      .whereNull("budget_examples.deleted_at")
      .select(
        "budget_examples.*",
        "product_templates.name as template_name",
        "product_templates.category as template_category",
        "glass_prices.name as glass_name",
        "glass_prices.sell_price as glass_sell_price"
      )
      .first();

    if (!example) return null;

    // Also fetch items for the base template if template_id is set
    let templateItems: any[] = [];
    if (example.template_id) {
      templateItems = await scoped("template_items")
        .where({ template_id: example.template_id })
        .orderBy("sort_order", "asc");
    }

    return { ...example, template_items: templateItems };
  }

  async createBudgetExample(data: {
    name: string;
    description?: string;
    template_id?: string;
    default_width?: number;
    default_height?: number;
    default_glass_id?: string;
    payment_condition?: string;
    estimated_price?: number;
  }) {
    // Modelo e vidro vêm do corpo: têm de ser da empresa.
    await conferirNaEmpresa("product_templates", data.template_id, "Modelo não encontrado");
    await conferirNaEmpresa("glass_prices", data.default_glass_id, "Vidro não encontrado");
    const [inserted] = await db("budget_examples")
      .insert(withCompany({
        name: data.name,
        description: data.description || null,
        template_id: data.template_id || null,
        default_width: data.default_width || null,
        default_height: data.default_height || null,
        default_glass_id: data.default_glass_id || null,
        payment_condition: data.payment_condition || "50/50",
        estimated_price: data.estimated_price || 0
      }))
      .returning("*");

    return inserted;
  }

  async deleteBudgetExample(id: string) {
    const count = await scoped("budget_examples")
      .where({ id })
      .update({ deleted_at: db.fn.now() });

    if (count === 0) throw new Error("Budget example not found");
    return { success: true };
  }
}

/** Um id vindo do corpo, quando informado, tem de ser da empresa. */
async function conferirNaEmpresa(tabela: string, id: string | undefined, erro: string): Promise<void> {
  if (id && !(await scoped(tabela).where({ id }).first())) throw new Error(erro);
}

export const configService = new ConfigService();
