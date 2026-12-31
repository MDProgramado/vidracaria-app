import { Request, Response, NextFunction } from 'express';
import { gdprService } from './gdpr.service';
import { ehUuid, pedidoPublicoSchema, vincularClienteSchema } from './gdpr.schema';

/** Pedido ou cliente que não é da empresa (ou não existe) dá 404, sem dizer qual (seção 9). */
function statusDoErro(error: any): number {
  const mensagem: string = error?.message ?? '';
  if (/^(Solicitação GDPR não encontrada|Cliente não encontrado)/.test(mensagem)) return 404;
  if (mensagem === 'O pedido já está ligado a um cliente') return 409;
  return 400;
}

/** Empresa do link público que não existe, ou id torto: sempre a mesma resposta. */
const NAO_ACHOU = { error: 'Vidraçaria não encontrada' };

export class GdprController {
  async nomeDaEmpresa(req: Request, res: Response, next: NextFunction) {
    try {
      const nome = await gdprService.nomeDaEmpresa(String(req.params.companyId));
      if (!nome) return res.status(404).json(NAO_ACHOU);
      return res.status(200).json({ nome });
    } catch (error) {
      return next(error);
    }
  }

  async criarPedidoPublico(req: Request, res: Response, next: NextFunction) {
    try {
      const companyId = String(req.params.companyId);
      if (!(await gdprService.nomeDaEmpresa(companyId))) return res.status(404).json(NAO_ACHOU);
      const dados = pedidoPublicoSchema.safeParse(req.body ?? {});
      if (!dados.success) {
        return res.status(400).json({ error: dados.error.issues[0]?.message ?? 'Dados inválidos' });
      }
      await gdprService.criarPedidoPublico(companyId, dados.data);
      // Sem nenhum id na resposta: nem da empresa, nem do pedido.
      return res.status(201).json({ ok: true });
    } catch (error) {
      return next(error);
    }
  }

  async vincularCliente(req: Request, res: Response) {
    try {
      const requestId = String(req.params.id);
      if (!ehUuid(requestId)) return res.status(404).json({ error: 'Solicitação GDPR não encontrada' });
      const dados = vincularClienteSchema.safeParse(req.body ?? {});
      if (!dados.success) return res.status(400).json({ error: dados.error.issues[0]?.message ?? 'Dados inválidos' });
      const result = await gdprService.vincularCliente(requestId, dados.data.client_id);
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(statusDoErro(error)).json({ error: error.message });
    }
  }

  async getRequests(req: Request, res: Response) {
    try {
      const requests = await gdprService.getRequests();
      return res.status(200).json(requests);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async processDeletion(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const adminId = (req as any).user?.userId;

      if (!adminId) {
        return res.status(401).json({ error: 'Não autorizado.' });
      }

      const result = await gdprService.processDeletion(id as string, adminId);
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(statusDoErro(error)).json({ error: error.message });
    }
  }

  async rejectDeletion(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const adminId = (req as any).user?.userId;

      if (!adminId) {
        return res.status(401).json({ error: 'Não autorizado.' });
      }

      const result = await gdprService.rejectDeletion(id as string, adminId, reason);
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(statusDoErro(error)).json({ error: error.message });
    }
  }
}

export const gdprController = new GdprController();
