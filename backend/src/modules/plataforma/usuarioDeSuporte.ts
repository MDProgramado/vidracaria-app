/**
 * O usuário oculto "Suporte da plataforma" de cada empresa (seção 7.7 do
 * desenho). Papel ADMIN, sem senha: o '!' não é um hash do bcrypt. O login e a
 * renovação não acham esse usuário (funções do banco), e ele não aparece em
 * listas nem contagens.
 */
import type { Knex } from 'knex';

export const NOME_DO_SUPORTE = 'Suporte da plataforma';

export function emailDoSuporte(companyId: string): string {
  return `suporte-${companyId}@plataforma.invalid`;
}

/**
 * Devolve o id do usuário de suporte da empresa e cria se faltar. Quem chama
 * já está no contexto da empresa. Duas chamadas ao mesmo tempo não criam dois:
 * o índice único parcial `users_um_suporte_por_empresa` segura o segundo.
 */
export async function garantirUsuarioDeSuporte(conn: Knex | Knex.Transaction, companyId: string): Promise<string> {
  await conn.raw(
    `INSERT INTO users (company_id, name, email, password_hash, role, is_platform_support)
     VALUES (?, ?, ?, '!', 'ADMIN', true)
     ON CONFLICT (company_id) WHERE is_platform_support DO NOTHING`,
    [companyId, NOME_DO_SUPORTE, emailDoSuporte(companyId)],
  );
  const linha = await conn('users').where({ company_id: companyId, is_platform_support: true }).first('id');
  return linha.id;
}
