import { Request, Response } from "express";
import { configService } from "./config.service";
import { 
  glassPriceSchema, accessorySchema, laborPriceSchema, 
  productTemplateSchema, companySettingsSchema, systemParametersSchema 
} from "./config.schema";

/** Registro de outra empresa ou inexistente: 404 (seção 9 do desenho). */
function statusDoErro(e: any, padrao: number): number {
  return typeof e?.message === "string" && e.message.includes("não encontrad") ? 404 : padrao;
}

export class ConfigController {
  // --- GLASS PRICES ---
  async getGlassPrices(req: Request, res: Response) {
    try {
      const data = await configService.getGlassPrices();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async createGlassPrice(req: Request, res: Response) {
    try {
      const data = glassPriceSchema.parse({ body: req.body }).body;
      const result = await configService.createGlassPrice(data);
      res.status(201).json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async updateGlassPrice(req: Request, res: Response) {
    try {
      const data = glassPriceSchema.parse({ body: req.body }).body;
      const result = await configService.updateGlassPrice(req.params.id as string, data);
      res.json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async deleteGlassPrice(req: Request, res: Response) {
    try {
      await configService.deleteGlassPrice(req.params.id as string);
      res.status(204).send();
    } catch (e: any) { res.status(404).json({ error: e.message }); }
  }

  // --- ACCESSORIES ---
  async getAccessories(req: Request, res: Response) {
    try {
      const data = await configService.getAccessories();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async createAccessory(req: Request, res: Response) {
    try {
      const data = accessorySchema.parse({ body: req.body }).body;
      const result = await configService.createAccessory(data);
      res.status(201).json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async updateAccessory(req: Request, res: Response) {
    try {
      const data = accessorySchema.parse({ body: req.body }).body;
      const result = await configService.updateAccessory(req.params.id as string, data);
      res.json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async deleteAccessory(req: Request, res: Response) {
    try {
      await configService.deleteAccessory(req.params.id as string);
      res.status(204).send();
    } catch (e: any) { res.status(404).json({ error: e.message }); }
  }

  // --- LABOR PRICES ---
  async getLaborPrices(req: Request, res: Response) {
    try {
      const data = await configService.getLaborPrices();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async createLaborPrice(req: Request, res: Response) {
    try {
      const data = laborPriceSchema.parse({ body: req.body }).body;
      const result = await configService.createLaborPrice(data);
      res.status(201).json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async updateLaborPrice(req: Request, res: Response) {
    try {
      const data = laborPriceSchema.parse({ body: req.body }).body;
      const result = await configService.updateLaborPrice(req.params.id as string, data);
      res.json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async deleteLaborPrice(req: Request, res: Response) {
    try {
      await configService.deleteLaborPrice(req.params.id as string);
      res.status(204).send();
    } catch (e: any) { res.status(404).json({ error: e.message }); }
  }

  // --- PRODUCT TEMPLATES ---
  async getTemplates(req: Request, res: Response) {
    try {
      const data = await configService.getTemplates();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async createTemplate(req: Request, res: Response) {
    try {
      const data = productTemplateSchema.parse({ body: req.body }).body;
      const result = await configService.createTemplate(data);
      res.status(201).json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async updateTemplate(req: Request, res: Response) {
    try {
      const data = productTemplateSchema.parse({ body: req.body }).body;
      const result = await configService.updateTemplate(req.params.id as string, data);
      res.json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }
  async deleteTemplate(req: Request, res: Response) {
    try {
      await configService.deleteTemplate(req.params.id as string);
      res.status(204).send();
    } catch (e: any) { res.status(404).json({ error: e.message }); }
  }

  // --- COMPANY SETTINGS ---
  async getCompany(req: Request, res: Response) {
    try {
      const data = await configService.getCompany();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async updateCompany(req: Request, res: Response) {
    try {
      const data = companySettingsSchema.parse({ body: req.body }).body;
      const result = await configService.updateCompany(data);
      res.json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }

  // --- SYSTEM PARAMETERS ---
  async getParameters(req: Request, res: Response) {
    try {
      const data = await configService.getParameters();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async updateParameters(req: Request, res: Response) {
    try {
      const data = systemParametersSchema.parse({ body: req.body }).body;
      const result = await configService.updateParameters(data);
      res.json(result);
    } catch (e: any) { res.status(statusDoErro(e, 400)).json({ error: e.message || e.issues }); }
  }

  // --- BUDGET EXAMPLES (EXEMPLOS DE SUCESSO) ---
  async getBudgetExamples(req: Request, res: Response) {
    try {
      const data = await configService.getBudgetExamples();
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async getBudgetExampleById(req: Request, res: Response) {
    try {
      const data = await configService.getBudgetExampleById(req.params.id as string);
      if (!data) return res.status(404).json({ error: "Exemplo não encontrado" });
      res.json(data);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  }
  async createBudgetExample(req: Request, res: Response) {
    try {
      const result = await configService.createBudgetExample(req.body);
      res.status(201).json(result);
    } catch (e: any) {
      const naoEncontrado = /^(Modelo|Vidro) não encontrado/.test(e?.message || "");
      res.status(naoEncontrado ? 404 : 400).json({ error: e.message });
    }
  }
  async deleteBudgetExample(req: Request, res: Response) {
    try {
      await configService.deleteBudgetExample(req.params.id as string);
      res.status(204).send();
    } catch (e: any) { res.status(404).json({ error: e.message }); }
  }
}

export const configController = new ConfigController();
