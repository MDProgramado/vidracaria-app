import { Request, Response } from 'express';
import { scheduleService } from './schedule.service';
import { AuthRequest } from '../../middleware/auth';

/** "Não encontrado" vira 404; o resto usa o status padrão da rota. */
function statusDoErro(error: any, padrao: number): number {
  return /^(Evento|Orçamento|Ordem de serviço|Membro da equipe) não encontrad/.test(error?.message || '') ? 404 : padrao;
}

export const scheduleController = {
  async list(req: AuthRequest, res: Response) {
    try {
      const user = req.user;
      let team_member_id = req.query.team_member_id as string;

      // Se for instalador, forçar a ver apenas sua agenda
      if (user?.role === 'INSTALADOR' && user.teamMemberId) {
        team_member_id = user.teamMemberId;
      }

      const filters = {
        start: req.query.start as string,
        end: req.query.end as string,
        team_member_id,
        status: req.query.status as string
      };
      const events = await scheduleService.listEvents(filters);
      res.json(events);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getPendingTasks(req: Request, res: Response) {
    try {
      const data = await scheduleService.getPendingTasks();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async create(req: Request, res: Response) {
    try {
      const force = req.query.force === 'true';
      const event = await scheduleService.createEvent(req.body, force);
      res.status(201).json(event);
    } catch (error: any) {
      if (error.message?.includes('CONFLITO_AGENDA')) {
        res.status(409).json({ error: error.message, isConflict: true });
      } else {
        res.status(statusDoErro(error, 400)).json({ error: error.message || error.errors });
      }
    }
  },

  async update(req: Request, res: Response) {
    try {
      const force = req.query.force === 'true';
      const event = await scheduleService.updateEvent(req.params.id as string, req.body, force);
      res.json(event);
    } catch (error: any) {
      if (error.message?.includes('CONFLITO_AGENDA')) {
        res.status(409).json({ error: error.message, isConflict: true });
      } else {
        res.status(statusDoErro(error, 400)).json({ error: error.message || error.errors });
      }
    }
  },

  async move(req: Request, res: Response) {
    try {
      const event = await scheduleService.moveEvent(req.params.id as string, req.body);
      res.json(event);
    } catch (error: any) {
      if (error.message?.includes('CONFLITO_AGENDA')) {
        res.status(409).json({ error: error.message, isConflict: true });
      } else {
        res.status(statusDoErro(error, 400)).json({ error: error.message || error.errors });
      }
    }
  },

  async remove(req: Request, res: Response) {
    try {
      await scheduleService.deleteEvent(req.params.id as string);
      res.status(204).send();
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  },

  async checkConflicts(req: Request, res: Response) {
    try {
      const start = req.query.start as string;
      const end = req.query.end as string;
      const teamIds = (req.query.team_member_ids as string)?.split(',') || [];
      const excludeId = req.query.exclude_event_id as string;

      if (!start || !end || teamIds.length === 0) {
        return res.status(400).json({ error: 'Parâmetros inválidos para checagem' });
      }

      const conflicts = await scheduleService.checkConflicts(start, end, teamIds, excludeId);
      res.json({ conflicts });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
};
