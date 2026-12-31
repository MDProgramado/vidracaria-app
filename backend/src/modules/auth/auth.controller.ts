import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { env } from '../../config/env';
import { loginSchema, trocarSenhaSchema } from './auth.schema';
import { EmpresaBloqueadaError } from '../../shared/errors';

function gravarCookieDeRenovacao(res: Response, refreshToken: string): void {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
  });
}

export const AuthController = {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const validatedData = loginSchema.parse(req.body);
      const { user, accessToken, refreshToken } = await AuthService.login(validatedData);

      gravarCookieDeRenovacao(res, refreshToken);

      res.status(200).json({ user, accessToken });
    } catch (error) {
      next(error);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.cookies;

      if (!refreshToken) {
        res.status(401).json({ error: 'Refresh token não fornecido' });
        return;
      }

      const { accessToken, refreshToken: newRefreshToken } = await AuthService.refreshToken(refreshToken);

      gravarCookieDeRenovacao(res, newRefreshToken);

      res.status(200).json({ accessToken });
    } catch (error) {
      // If refresh fails, clear the cookie and send 401
      res.clearCookie('refreshToken');
      if (error instanceof EmpresaBloqueadaError) {
        res.status(error.statusCode).json({ error: error.message, code: error.code });
        return;
      }
      res.status(401).json({ error: 'Sessão expirada' });
    }
  },

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      // req.user is set by the authentication middleware
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Não autorizado' });
        return;
      }

      const user = await AuthService.getMe(userId, Boolean((req as any).user?.supportBy));
      res.status(200).json({ user });
    } catch (error) {
      next(error);
    }
  },

  /** Troca a senha de quem está logado; responde como o login, com tokens novos. */
  async trocarSenha(req: Request, res: Response, next: NextFunction) {
    const userId = (req as any).user?.userId;
    if (!userId) {
      res.status(401).json({ error: 'Não autorizado' });
      return;
    }
    const dados = trocarSenhaSchema.safeParse(req.body ?? {});
    if (!dados.success) {
      res.status(400).json({ error: dados.error.issues[0]?.message ?? 'Dados inválidos' });
      return;
    }
    try {
      const { user, accessToken, refreshToken } = await AuthService.trocarSenha(userId, dados.data);
      gravarCookieDeRenovacao(res, refreshToken);
      res.status(200).json({ user, accessToken });
    } catch (error) {
      next(error);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      res.clearCookie('refreshToken');
      res.status(200).json({ message: 'Logout realizado com sucesso' });
    } catch (error) {
      next(error);
    }
  }
};
