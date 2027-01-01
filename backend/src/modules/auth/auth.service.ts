import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import db from '../../config/database';
import { LoginInput, TrocarSenhaInput } from './auth.schema';
import { env } from '../../config/env';
import { companyIsActive } from '../../shared/companyStatus';
import { EmpresaBloqueadaError, ValidationError } from '../../shared/errors';
import { runAsCompany } from '../../shared/companyContext';
import { scoped } from '../../shared/companyScope';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';
const JWT_REFRESH_SECRET = env.JWT_REFRESH_SECRET || 'super-refresh-secret-key';
const RODADAS_DO_BCRYPT = 12;

type UsuarioDoBanco = {
  id: string;
  name: string;
  email: string;
  role: string;
  team_member_id?: string | null;
  company_id: string;
};

/** O painel da plataforma mostra o último acesso de cada vidraçaria (etapa 5). */
async function gravarUltimoAcesso(userId: string, companyId: string): Promise<void> {
  // O await fica dentro: a consulta do Knex só roda quando é esperada, e precisa
  // rodar dentro do contexto da empresa.
  await runAsCompany(companyId, async () => {
    await scoped('users').where({ id: userId }).update({ last_login_at: new Date() });
  });
}

/** Se o usuário ainda está com a senha temporária (etapa 5). Lido sempre do banco. */
async function precisaTrocarSenha(userId: string, companyId: string): Promise<boolean> {
  return runAsCompany(companyId, async () => {
    const linha = await scoped('users').where({ id: userId }).first('must_change_password');
    return Boolean(linha?.must_change_password);
  });
}

/** Os dois tokens. Com a senha temporária, os dois levam `trocarSenha: true`. */
function emitirTokens(user: UsuarioDoBanco, trocarSenha: boolean) {
  const payload = {
    userId: user.id,
    role: user.role,
    teamMemberId: user.team_member_id,
    companyId: user.company_id,
    ...(trocarSenha ? { trocarSenha: true } : {}),
  };
  return {
    accessToken: jwt.sign(payload, JWT_SECRET, { expiresIn: '15m' }),
    refreshToken: jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: '7d' }),
  };
}

export function usuarioDaResposta(user: UsuarioDoBanco, trocarSenha: boolean) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    teamMemberId: user.team_member_id,
    companyId: user.company_id,
    precisaTrocarSenha: trocarSenha,
  };
}

export type UsuarioDaResposta = ReturnType<typeof usuarioDaResposta>;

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

    const trocarSenha = await precisaTrocarSenha(user.id, user.company_id);
    return { user: usuarioDaResposta(user, trocarSenha), ...emitirTokens(user, trocarSenha) };
  },

  async refreshToken(token: string) {
    try {
      const decoded = jwt.verify(token, JWT_REFRESH_SECRET) as any;
      // O suporte não tem renovação (etapa 6). Esse token nunca é emitido; é uma defesa.
      if (decoded.supportBy) throw new Error('Acesso de suporte não renova');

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

      // A marca vem do banco. Um cookie com a marca de uma senha temporária que
      // já foi trocada é de uma sessão aberta antes da troca: não renova. A
      // sessão de quem trocou recebeu um cookie novo, sem a marca.
      const trocarSenha = await precisaTrocarSenha(user.id, user.company_id);
      if (decoded.trocarSenha && !trocarSenha) {
        throw new Error('Sessão aberta com a senha temporária');
      }
      return emitirTokens(user, trocarSenha);
    } catch (error) {
      if (error instanceof EmpresaBloqueadaError) throw error;
      throw new Error('Refresh token inválido ou expirado');
    }
  },

  async getMe(userId: string, suporte = false) {
    // Roda dentro da requisição: o authenticate já pôs a empresa no contexto.
    const user = await db('users').where({ id: userId }).first();
    if (!user) {
      throw new Error('Usuário não encontrado');
    }

    const resposta = usuarioDaResposta(user, Boolean(user.must_change_password));
    return suporte ? { ...resposta, suporte: true as const } : resposta;
  },

  /** Troca a senha de quem está logado e desliga a senha temporária. */
  async trocarSenha(userId: string, dados: TrocarSenhaInput) {
    // Roda dentro da requisição: o authenticate já pôs a empresa no contexto.
    const user = await scoped('users').where({ id: userId }).whereNull('deleted_at').first();
    if (!user || !(await bcrypt.compare(dados.senhaAtual, user.password_hash))) {
      throw new ValidationError('Senha atual incorreta');
    }

    await scoped('users').where({ id: userId }).update({
      password_hash: await bcrypt.hash(dados.senhaNova, RODADAS_DO_BCRYPT),
      must_change_password: false,
      updated_at: new Date(),
    });

    return { user: usuarioDaResposta(user, false), ...emitirTokens(user, false) };
  },
};
