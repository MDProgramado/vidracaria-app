import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import db from '../../config/database';
import { LoginInput } from './auth.schema';
import { env } from '../../config/env';
import { companyIsActive } from '../../shared/companyStatus';
import { EmpresaBloqueadaError } from '../../shared/errors';
import { runAsCompany } from '../../shared/companyContext';
import { scoped } from '../../shared/companyScope';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';
const JWT_REFRESH_SECRET = env.JWT_REFRESH_SECRET || 'super-refresh-secret-key';

/** O painel da plataforma mostra o último acesso de cada vidraçaria (etapa 5). */
async function gravarUltimoAcesso(userId: string, companyId: string): Promise<void> {
  // O await fica dentro: a consulta do Knex só roda quando é esperada, e precisa
  // rodar dentro do contexto da empresa.
  await runAsCompany(companyId, async () => {
    await scoped('users').where({ id: userId }).update({ last_login_at: new Date() });
  });
}

export const AuthService = {
  async login(data: LoginInput) {
    const { email, password } = data;

    // Função do banco: o login roda antes de existir empresa no contexto.
    const { rows } = await db.raw('SELECT * FROM app_usuario_para_login(?)', [email]);
    const user = rows[0];
    if (!user) {
      throw new Error('E-mail ou senha inválidos');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('E-mail ou senha inválidos');
    }

    // Só depois da senha certa, para não revelar que o e-mail existe.
    if (!(await companyIsActive(user.company_id))) {
      throw new EmpresaBloqueadaError();
    }
    await gravarUltimoAcesso(user.id, user.company_id);

    const accessToken = jwt.sign(
      { userId: user.id, role: user.role, teamMemberId: user.team_member_id, companyId: user.company_id },
      JWT_SECRET,
      { expiresIn: '15m' }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, role: user.role, teamMemberId: user.team_member_id, companyId: user.company_id },
      JWT_REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teamMemberId: user.team_member_id,
        companyId: user.company_id,
      },
      accessToken,
      refreshToken
    };
  },

  async refreshToken(token: string) {
    try {
      const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as any;
      
      // Função do banco: a renovação também roda sem empresa no contexto.
      const { rows } = await db.raw('SELECT * FROM app_usuario_por_id(?)', [decoded.userId]);
      const user = rows[0];
      if (!user) {
        throw new Error('Usuário não encontrado');
      }

      if (!(await companyIsActive(user.company_id))) {
        throw new EmpresaBloqueadaError();
      }
      await gravarUltimoAcesso(user.id, user.company_id);

      const newAccessToken = jwt.sign(
        { userId: user.id, role: user.role, teamMemberId: user.team_member_id, companyId: user.company_id },
        JWT_SECRET,
        { expiresIn: '15m' }
      );

      const newRefreshToken = jwt.sign(
        { userId: user.id, role: user.role, teamMemberId: user.team_member_id, companyId: user.company_id },
        JWT_REFRESH_SECRET,
        { expiresIn: '7d' }
      );

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      if (error instanceof EmpresaBloqueadaError) throw error;
      throw new Error('Refresh token inválido ou expirado');
    }
  },

  async getMe(userId: string) {
    const user = await db('users').where({ id: userId }).first();
    if (!user) {
      throw new Error('Usuário não encontrado');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      teamMemberId: user.team_member_id,
      companyId: user.company_id,
    };
  }
};
