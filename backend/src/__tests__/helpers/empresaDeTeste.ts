/**
 * Empresas de teste para os testes de isolamento A/B (seção 9 do desenho).
 */
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import db from '../../config/database';
import { runAsCompany } from '../../shared/companyContext';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';

export async function criarEmpresaDeTeste(
  nome: string,
): Promise<{ companyId: string; userId: string; token: string }> {
  const [{ id: companyId }] = await db('companies').insert({ name: nome }).returning('id');
  const [{ id: userId }] = await db('users')
    .insert({
      name: `Admin de ${nome}`,
      email: `admin-${crypto.randomUUID()}@teste.local`,
      password_hash: 'sem-login-por-senha',
      role: 'ADMIN',
      company_id: companyId,
    })
    .returning('id');
  const token = jwt.sign(
    { userId, role: 'ADMIN', teamMemberId: null, companyId },
    process.env.JWT_SECRET as string,
    { expiresIn: '15m' },
  );
  return { companyId, userId, token };
}

/**
 * Apaga tudo o que é da empresa, em qualquer tabela com company_id, e a empresa.
 * As chaves estrangeiras ficam desligadas só dentro desta transação
 * (o usuário do banco de teste é superusuário).
 */
export async function apagarEmpresaDeTeste(companyId: string): Promise<void> {
  await db.transaction(async (trx) => {
    await trx.raw('SET LOCAL session_replication_role = replica');
    const tabelas: string[] = await trx('information_schema.columns')
      .where({ table_schema: 'public', column_name: 'company_id' })
      .pluck('table_name');
    for (const tabela of tabelas) {
      await trx(tabela).where('company_id', companyId).del();
    }
    await trx('companies').where('id', companyId).del();
  });
}

/** Um `it` que roda dentro de uma empresa (a modelo, se não disser outra). */
export function itNaEmpresa(nome: string, fn: () => Promise<unknown>, companyId = TEMPLATE_COMPANY_ID): void {
  it(nome, () => runAsCompany(companyId, fn));
}
