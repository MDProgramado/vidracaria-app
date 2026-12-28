import { Request, Response } from "express";
import { clientsService } from "./clients.service";
import { createClientSchema, updateClientSchema, createWorksiteSchema, createContactSchema } from "./clients.schema";

/** Cliente de outra empresa ou inexistente: 404 (seção 9 do desenho). */
function statusDoErro(error: any, padrao: number): number {
  return error?.message === "Cliente não encontrado" ? 404 : padrao;
}

export class ClientsController {
  async getClients(req: Request, res: Response) {
    try {
      const search = req.query.search as string;
      const type = req.query.type as string;
      const status = req.query.status as string;
      const rawPage = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
      const rawLimit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
      const page = rawPage !== undefined && !isNaN(rawPage) && rawPage > 0 ? rawPage : undefined;
      const limit = rawLimit !== undefined && !isNaN(rawLimit) && rawLimit > 0 ? rawLimit : undefined;

      const result = await clientsService.getClients({ search, type, status, page, limit });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  async getClientById(req: Request, res: Response) {
    try {
      const client = await clientsService.getClientById(req.params.id as string);
      res.json(client);
    } catch (error: any) {
      if (error.message === "Cliente não encontrado") {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  }

  async createClient(req: Request, res: Response) {
    try {
      const data = createClientSchema.parse({ body: req.body }).body;
      const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
      const client = await clientsService.createClient(data, ipAddress);
      res.status(201).json(client);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message || error.issues });
    }
  }

  async updateClient(req: Request, res: Response) {
    try {
      const data = updateClientSchema.parse({ body: req.body }).body;
      const client = await clientsService.updateClient(req.params.id as string, data);
      res.json(client);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message || error.issues });
    }
  }

  async deleteClient(req: Request, res: Response) {
    try {
      await clientsService.deleteClient(req.params.id as string);
      res.status(204).send();
    } catch (error: any) {
      if (error.statusCode === 409 || error.message?.includes("pendentes")) {
        res.status(409).json({ error: error.message });
      } else if (error.message === "Cliente não encontrado") {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  }

  async createWorksite(req: Request, res: Response) {
    try {
      const data = createWorksiteSchema.parse({ body: req.body }).body;
      const worksite = await clientsService.createWorksite(req.params.id as string, data);
      res.status(201).json(worksite);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message || error.issues });
    }
  }

  async createContact(req: Request, res: Response) {
    try {
      const data = createContactSchema.parse({ body: req.body }).body;
      const contact = await clientsService.createContact(req.params.id as string, data);
      res.status(201).json(contact);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message || error.issues });
    }
  }

  async uploadAttachment(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
      }
      const tag = req.body.tag as string | undefined;
      const attachment = await clientsService.uploadAttachment(req.params.id as string, req.file, tag);
      res.status(201).json(attachment);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  }

  async getAttachments(req: Request, res: Response) {
    try {
      const attachments = await clientsService.getAttachments(req.params.id as string);
      res.json(attachments);
    } catch (error: any) {
      res.status(statusDoErro(error, 500)).json({ error: error.message });
    }
  }

  async deleteAttachment(req: Request, res: Response) {
    try {
      await clientsService.deleteAttachment(req.params.attachmentId as string);
      res.status(204).send();
    } catch (error: any) {
      if (error.message === "Anexo não encontrado") {
        res.status(404).json({ error: error.message });
      } else {
        res.status(500).json({ error: error.message });
      }
    }
  }
}

export const clientsController = new ClientsController();
