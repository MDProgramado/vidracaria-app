import type { Knex } from 'knex';
import db from '../config/database';
import { currentCompanyId } from './companyContext';

/**
 * Consulta já filtrada pela empresa da requisição (seção 7.5 do desenho).
 * Aceita 'budgets' ou 'budgets as b'; no segundo caso filtra por b.company_id.
 * Dentro de transação, passe a transação em `conn`.
 */
export function scoped(table: string, conn: Knex | Knex.Transaction = db): Knex.QueryBuilder {
  const companyId = currentCompanyId();
  const alias = table.match(/\s+as\s+(\w+)\s*$/i)?.[1] ?? table.trim();
  return conn(table).where(`${alias}.company_id`, companyId);
}

/** Põe a empresa da requisição em uma linha (ou em cada linha) a gravar. */
export function withCompany<T extends object>(row: T): T & { company_id: string };
export function withCompany<T extends object>(rows: T[]): Array<T & { company_id: string }>;
export function withCompany<T extends object>(data: T | T[]) {
  const companyId = currentCompanyId();
  return Array.isArray(data)
    ? data.map((row) => ({ ...row, company_id: companyId }))
    : { ...data, company_id: companyId };
}
