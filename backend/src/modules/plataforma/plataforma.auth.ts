/**
 * Login do painel da plataforma (seção 7.6 do desenho).
 *
 * O token tem `scope: 'platform'` e nenhum `companyId`. Por isso o
 * `authenticate` das empresas não o aceita, e o `autenticarPlataforma` não
 * aceita o token de empresa. Dura 2 horas e não renova: depois, entra de novo.
 */
import { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import db from '../../config/database';
import { env } from '../../config/env';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';
const INVALIDO = { error: 'E-mail ou senha inválidos' };
const TOKEN_INVALIDO = { error: 'Token inválido ou expirado' };

export type PlataformaRequest = Request & { admin?: { adminId: string } };

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(255),
  password: z.string().min(1).max(200),
});

export async function loginDaPlataforma(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const dados = loginSchema.safeParse(req.body);
    if (!dados.success) {
      res.status(401).json(INVALIDO);
      return;
    }
    const admin = await db('platform_admins').where({ email: dados.data.email }).first();
    if (!admin || !(await bcrypt.compare(dados.data.password, admin.password_hash))) {
      res.status(401).json(INVALIDO);
      return;
    }
    const token = jwt.sign({ adminId: admin.id, scope: 'platform' }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ token, admin: { id: admin.id, name: admin.name, email: admin.email } });
  } catch (erro) {
    next(erro);
  }
}

export async function autenticarPlataforma(req: PlataformaRequest, res: Response, next: NextFunction): Promise<void> {
  const cabecalho = req.headers.authorization;
  if (!cabecalho?.startsWith('Bearer ')) {
    res.status(401).json(TOKEN_INVALIDO);
    return;
  }
  let adminId: string;
  try {
    const decodificado = jwt.verify(cabecalho.slice(7), JWT_SECRET) as { adminId?: unknown; scope?: unknown };
    if (decodificado.scope !== 'platform' || typeof decodificado.adminId !== 'string') {
      res.status(401).json(TOKEN_INVALIDO);
      return;
    }
    adminId = decodificado.adminId;
  } catch {
    res.status(401).json(TOKEN_INVALIDO);
    return;
  }
  try {
    // O admin pode ter sido apagado depois do login.
    const existe = await db('platform_admins').where({ id: adminId }).first('id');
    if (!existe) {
      res.status(401).json(TOKEN_INVALIDO);
      return;
    }
  } catch (erro) {
    next(erro);
    return;
  }
  req.admin = { adminId };
  next();
}

/** O admin do token: o painel usa para conferir a sessão ao abrir. */
export async function adminLogado(req: PlataformaRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const admin = await db('platform_admins').where({ id: req.admin?.adminId }).first('id', 'name', 'email');
    res.json(admin);
  } catch (erro) {
    next(erro);
  }
}
