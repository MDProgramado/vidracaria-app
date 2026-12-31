import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../shared/errors';
import { bloquearSchema, cadastroSchema } from './empresas.schema';
import { cadastrarEmpresa } from './cadastroDeEmpresa';
import * as empresas from './empresas.service';

/**
 * Os erros do painel saem só com a mensagem, sem código interno.
 * Erro inesperado vira 500 genérico: a mensagem do banco não vai para a tela.
 */
function responderErro(erro: unknown, res: Response, next: NextFunction): void {
  if (erro instanceof AppError && erro.statusCode < 500) {
    res.status(erro.statusCode).json({ error: erro.message });
    return;
  }
  next(new AppError('Erro interno. Tente de novo.', 500, 'INTERNAL_ERROR'));
}

export const empresasController = {
  async listar(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.json(await empresas.listarEmpresas());
    } catch (erro) {
      responderErro(erro, res, next);
    }
  },

  async cadastrar(req: Request, res: Response, next: NextFunction): Promise<void> {
    const dados = cadastroSchema.safeParse(req.body ?? {});
    if (!dados.success) {
      res.status(400).json({ error: dados.error.issues[0]?.message ?? 'Dados inválidos' });
      return;
    }
    try {
      res.status(201).json(await cadastrarEmpresa(dados.data));
    } catch (erro) {
      responderErro(erro, res, next);
    }
  },

  async bloquear(req: Request, res: Response, next: NextFunction): Promise<void> {
    const dados = bloquearSchema.safeParse(req.body ?? {});
    if (!dados.success) {
      res.status(400).json({ error: 'Escreva o motivo do bloqueio.' });
      return;
    }
    try {
      res.json(await empresas.bloquear(String(req.params.id), dados.data.motivo));
    } catch (erro) {
      responderErro(erro, res, next);
    }
  },

  async desbloquear(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.json(await empresas.desbloquear(String(req.params.id)));
    } catch (erro) {
      responderErro(erro, res, next);
    }
  },
};
