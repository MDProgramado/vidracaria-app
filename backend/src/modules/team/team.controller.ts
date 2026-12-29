import { Request, Response } from 'express';
import { teamService } from './team.service';

export const teamController = {
  async list(req: Request, res: Response) {
    try {
      const includeInactive = req.query.include_inactive === 'true';
      const members = await teamService.listAll(includeInactive);
      res.json(members);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async create(req: Request, res: Response) {
    try {
      const member = await teamService.create(req.body);
      res.status(201).json(member);
    } catch (error: any) {
      res.status(400).json({ error: error.message || error.errors });
    }
  },

  async update(req: Request, res: Response) {
    try {
      const member = await teamService.update(req.params.id as string, req.body);
      res.json(member);
    } catch (error: any) {
      // Membro de outra empresa: 404, como se o id não existisse (seção 9).
      const status = error.message?.startsWith('Membro da equipe não encontrado') ? 404 : 400;
      res.status(status).json({ error: error.message || error.errors });
    }
  },

  async softDelete(req: Request, res: Response) {
    try {
      await teamService.softDelete(req.params.id as string);
      res.status(204).send();
    } catch (error: any) {
      res.status(404).json({ error: error.message });
    }
  }
};
