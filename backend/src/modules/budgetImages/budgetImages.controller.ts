import { Request, Response } from 'express';
import { referencePhotoService } from '../budgets/referencePhoto.service';
import { itemImageService } from './itemImage.service';
import { storage } from '../../shared/storage';
import { scoped } from '../../shared/companyScope';

/** "Não encontrado" vira 404; o resto usa o status padrão da rota. */
function statusDoErro(error: any, padrao: number): number {
  return /^(Item do orçamento|Orçamento) não encontrado/.test(error?.message || '') ? 404 : padrao;
}

/**
 * Controller de imagens do orçamento:
 *  - Catálogo de fotos de referência (Fonte 1)
 *  - Foto base / preview por item (Fonte 2)
 */

export class BudgetImagesController {
  // ─── CATÁLOGO DE FOTOS DE REFERÊNCIA (FONTE 1) ───

  async listReferencePhotos(req: Request, res: Response) {
    try {
      const category = (req.query.category as string) || undefined;
      const data = await referencePhotoService.list(category);
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  async createReferencePhoto(req: Request, res: Response) {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ error: 'Arquivo de imagem obrigatório' });
      }
      const { category, material, width_range, height_range, description } = req.body;
      const { processUpload } = await import('../../shared/imageProcessor');
      const processed = await processUpload(req.file.buffer, req.file.originalname || 'referencia.png');

      const photo = await referencePhotoService.create({
        photo_url: processed.optimizedUrl,
        category,
        material,
        width_range,
        height_range,
        description,
      });
      res.status(201).json(photo);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  async updateReferencePhoto(req: Request, res: Response) {
    try {
      const { category, material, width_range, height_range, description } = req.body;
      const photo = await referencePhotoService.update(req.params.id as string, {
        category,
        material,
        width_range,
        height_range,
        description,
      });
      if (!photo) return res.status(404).json({ error: 'Foto de referência não encontrada' });
      res.json(photo);
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  }

  async deleteReferencePhoto(req: Request, res: Response) {
    try {
      await referencePhotoService.delete(req.params.id as string);
      res.status(204).send();
    } catch (e: any) {
      res.status(404).json({ error: e.message });
    }
  }

  // ─── IMAGEM POR ITEM (FONTE 2) ───

  /** Anexa a foto real do ambiente ao item e dispara a geração assíncrona. */
  async uploadBasePhoto(req: Request, res: Response) {
    try {
      const itemId = (req.params.itemId || req.params.id) as string;
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({ error: 'Arquivo de imagem obrigatório' });
      }
      // Confere o item antes de gravar o arquivo: item de outra empresa é 404.
      const existe = await scoped('budget_items').where('id', itemId).first();
      if (!existe) return res.status(404).json({ error: 'Item do orçamento não encontrado' });
      const url = await storage.saveFile({
        buffer: req.file.buffer,
        originalname: req.file.originalname || 'ambiente.png',
        mimetype: req.file.mimetype,
      }, 'imagens');
      if (!url) {
        return res.status(500).json({ error: 'Falha ao salvar a foto do ambiente' });
      }
      const item = await itemImageService.attachBasePhoto(itemId, url);
      res.status(200).json(item);
    } catch (e: any) {
      res.status(statusDoErro(e, 400)).json({ error: e.message });
    }
  }

  /** Status atual da imagem de um item (polling do frontend). */
  async getItemImageStatus(req: Request, res: Response) {
    try {
      const itemId = (req.params.itemId || req.params.id) as string;
      const item = await scoped('budget_items').where('id', itemId).first();
      if (!item) return res.status(404).json({ error: 'Item não encontrado' });
      res.json({
        item_id: item.id,
        image_gen_status: item.image_gen_status,
        base_photo_url: item.base_photo_url,
        generated_image_url: item.generated_image_url,
        image_gen_error: item.image_gen_error,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  }

  async approveItemImage(req: Request, res: Response) {
    try {
      const itemId = (req.params.itemId || req.params.id) as string;
      const item = await itemImageService.approve(itemId);
      res.json(item);
    } catch (e: any) {
      res.status(statusDoErro(e, 400)).json({ error: e.message });
    }
  }

  async rejectItemImage(req: Request, res: Response) {
    try {
      const itemId = (req.params.itemId || req.params.id) as string;
      const item = await itemImageService.reject(itemId);
      res.json(item);
    } catch (e: any) {
      res.status(statusDoErro(e, 400)).json({ error: e.message });
    }
  }

  /** Pendências de aprovação de um orçamento (bloqueiam a exportação). */
  async listBudgetPendings(req: Request, res: Response) {
    try {
      const budgetId = req.params.id as string;
      const pendings = await itemImageService.listPendings(budgetId);
      res.json(pendings);
    } catch (e: any) {
      res.status(statusDoErro(e, 500)).json({ error: e.message });
    }
  }
}

export const budgetImagesController = new BudgetImagesController();
