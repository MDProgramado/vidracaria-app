import { Request, Response } from 'express';
import { usersService } from './users.service';

// Usuário ou membro de outra empresa: 404, como se o id não existisse (seção 9).
const naoEncontrado = (error: any) =>
  /^(Usuário não encontrado|Membro da equipe não encontrado)/.test(error.message ?? '');

export const usersController = {
  async getAll(req: Request, res: Response) {
    try {
      const users = await usersService.getAll();
      res.json(users);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getById(req: Request, res: Response) {
    try {
      const user = await usersService.getById(req.params.id as string);
      res.json(user);
    } catch (error: any) {
      res.status(404).json({ error: error.message });
    }
  },

  async create(req: Request, res: Response) {
    try {
      const user = await usersService.create(req.body);
      res.status(201).json(user);
    } catch (error: any) {
      if (error.statusCode === 409 || error.message?.includes('já está em uso')) {
        res.status(409).json({ error: error.message });
      } else if (naoEncontrado(error)) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(400).json({ error: error.message });
      }
    }
  },

  async update(req: Request, res: Response) {
    try {
      const user = await usersService.update(req.params.id as string, req.body);
      res.json(user);
    } catch (error: any) {
      if (error.statusCode === 409 || error.message?.includes('já está em uso')) {
        res.status(409).json({ error: error.message });
      } else if (naoEncontrado(error)) {
        res.status(404).json({ error: error.message });
      } else {
        res.status(400).json({ error: error.message });
      }
    }
  },

  async delete(req: Request, res: Response) {
    try {
      await usersService.delete(req.params.id as string);
      res.status(204).send();
    } catch (error: any) {
      res.status(naoEncontrado(error) ? 404 : 400).json({ error: error.message });
    }
  }
};
