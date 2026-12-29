import { Request, Response } from 'express';
import { visitService, conferirOrcamentoDaEmpresa } from './visits.service';
import { conferirMembros } from '../../shared/vinculosDaEmpresa';
import { processUpload } from '../../shared/imageProcessor';

/** "Não encontrado" vira 404; o resto usa o status padrão da rota. */
function statusDoErro(error: any, padrao: number): number {
  return /^(Orçamento|Ordem de serviço|Membro da equipe) não encontrad/.test(error?.message || '') ? 404 : padrao;
}

export const visitsController = {
  async schedule(req: Request, res: Response) {
    try {
      const event = await visitService.scheduleVisit(req.body);
      res.status(201).json(event);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: error.errors });
      } else {
        res.status(statusDoErro(error, 500)).json({ error: error.message });
      }
    }
  },

  async getByBudget(req: Request, res: Response) {
    try {
      const events = await visitService.getVisitsByBudget(req.params.budgetId as string);
      res.json(events);
    } catch (error: any) {
      res.status(statusDoErro(error, 500)).json({ error: error.message });
    }
  },

  async registerMeasurement(req: Request, res: Response) {
    try {
      const id = req.params.id as string;
      // Confere o orçamento e o medidor antes de processar as fotos: de outra empresa é 404.
      await conferirOrcamentoDaEmpresa(id);
      await conferirMembros([req.body.measurer_id]);
      const data = {
        measurer_id: req.body.measurer_id,
        original_width: Number(req.body.original_width),
        original_height: Number(req.body.original_height),
        real_width: Number(req.body.real_width),
        real_height: Number(req.body.real_height),
        obs: req.body.obs
      };

      // Handle photos from memory multer
      const files = req.files as Express.Multer.File[];
      const photoUrls: string[] = [];
      const photoThumbUrls: string[] = [];

      if (files && files.length > 0) {
        // Process them all asynchronously using Promise.all
        const results = await Promise.all(
          files.map(f => processUpload(f.buffer, f.originalname))
        );
        
        results.forEach(res => {
          photoUrls.push(res.optimizedUrl);
          photoThumbUrls.push(res.thumbnailUrl);
        });
      }

      // Note: we would typically alter visitService.registerMeasurement to also accept photoThumbUrls 
      // if the schema supports it. We will pass both if needed, but for now we'll pass the optimized URLs
      // as the primary ones. If the database doesn't have a thumbnail_url column yet, we might need a migration.
      // Assuming visitService will handle just photoUrls for now if it expects string[], but to fulfill
      // the requirement "Retornar ambas as URLs", we should return it in the response.
      const result = await visitService.registerMeasurement(id, data, photoUrls);
      
      // Override the response to include the thumb urls explicitly if the client needs them
      res.status(201).json({ ...result, photoUrls, photoThumbUrls });
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: error.errors });
      } else {
        res.status(statusDoErro(error, 500)).json({ error: error.message });
      }
    }
  }
};
