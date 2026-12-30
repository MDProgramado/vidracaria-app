/**
 * Põe a empresa modelo em cada linha dos seeds. O banco não tem mais
 * DEFAULT para `company_id` (etapa 2d3): quem grava diz a empresa.
 */
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';

export function naEmpresaModelo<T extends object>(linhas: T): T & { company_id: string };
export function naEmpresaModelo<T extends object>(linhas: T[]): Array<T & { company_id: string }>;
export function naEmpresaModelo<T extends object>(linhas: T | T[]) {
  const marcar = (l: T) => ({ ...l, company_id: TEMPLATE_COMPANY_ID });
  return Array.isArray(linhas) ? linhas.map(marcar) : marcar(linhas);
}
