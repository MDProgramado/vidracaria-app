import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import db from '../../config/database';
import { LoginInput } from './auth.schema';
import { env } from '../../config/env';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';
const JWT_REFRESH_SECRET = env.JWT_REFRESH_SECRET || 'super-refresh-secret-key';

export const AuthService = {
  async login(data: LoginInput) {
    const { email, password } = data;

    const user = await db('users').where({ email }).first();
    if (!user) {
      throw new Error('E-mail ou senha inválidos');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('E-mail ou senha inválidos');
    }

    const accessToken = jwt.sign(
      { userId: user.id, role: user.role, teamMemberId: user.team_member_id },
      JWT_SECRET,
      { expiresIn: '15m' }
    );

    const refreshToken = jwt.sign(
      { userId: user.id, role: user.role, teamMemberId: user.team_member_id },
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
      },
      accessToken,
      refreshToken
    };
  },

  async refreshToken(token: string) {
    try {
      const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as any;
      
      const user = await db('users').where({ id: decoded.userId }).first();
      if (!user) {
        throw new Error('Usuário não encontrado');
      }

      const newAccessToken = jwt.sign(
        { userId: user.id, role: user.role, teamMemberId: user.team_member_id },
        JWT_SECRET,
        { expiresIn: '15m' }
      );

      const newRefreshToken = jwt.sign(
        { userId: user.id, role: user.role, teamMemberId: user.team_member_id },
        JWT_REFRESH_SECRET,
        { expiresIn: '7d' }
      );

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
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
    };
  }
};
