import { Request, Response } from 'express';
import { AppError } from '../../shared/errors';
import { logger } from '../../shared/logger';
import { bloquearSchema, cadastroSchema } from './empresas.schema';
import { cadastrarEmpresa } from './cadastroDeEmpresa';
import { entrarParaSuporte } from './acessoDeSuporte';
import type { PlataformaRequest } from './plataforma.auth';
import * as empresas from './empresas.service';

/**
 * Os erros do painel saem só com a mensagem, sem código interno.
 * Erro inesperado vira 500 genérico: a mensagem do banco não vai para a tela,
 * mas o erro original vai para o log.
 */
function responderErro(erro: unknown, res: Response): void {
  if (erro instanceof AppError && erro.statusCode < 500) {
    res.status(erro.statusCode).json({ error: erro.message });
    return;
  }
  logger.error('Erro no painel da plataforma:', erro);
  res.status(500).json({ error: 'Erro interno. Tente de novo.' });
}

export const empresasController = {
  async listar(_req: Request, res: Response): Promise<void> {
    try {
      res.json(await empresas.listarEmpresas());
    } catch (erro) {
      responderErro(erro, res);
    }
  },

  async cadastrar(req: Request, res: Response): Promise<void> {
    const dados = cadastroSchema.safeParse(req.body ?? {});
    if (!dados.success) {
      res.status(400).json({ error: dados.error.issues[0]?.message ?? 'Dados inválidos' });
      return;
    }
    try {
      res.status(201).json(await cadastrarEmpresa(dados.data));
    } catch (erro) {
      responderErro(erro, res);
    }
  },

  async bloquear(req: Request, res: Response): Promise<void> {
    const dados = bloquearSchema.safeParse(req.body ?? {});
    if (!dados.success) {
      res.status(400).json({ error: 'Escreva o motivo do bloqueio.' });
      return;
    }
    try {
      res.json(await empresas.bloquear(String(req.params.id), dados.data.motivo));
    } catch (erro) {
      responderErro(erro, res);
    }
  },

  /** "Entrar para suporte" (seção 7.7): token de 1 hora, sem cookie de renovação. */
  async entrarParaSuporte(req: PlataformaRequest, res: Response): Promise<void> {
    try {
      res.status(201).json(await entrarParaSuporte(String(req.params.id), String(req.admin?.adminId), req.ip));
    } catch (erro) {
      responderErro(erro, res);
    }
  },

  async desbloquear(req: Request, res: Response): Promise<void> {
    try {
      res.json(await empresas.desbloquear(String(req.params.id)));
    } catch (erro) {
      responderErro(erro, res);
    }
  },
};
