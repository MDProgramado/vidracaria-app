import db from '../config/database';

/** Empresa existe, está ATIVA e não foi apagada (seção 7.6 do desenho). */
export async function companyIsActive(companyId: string): Promise<boolean> {
  const empresa = await db('companies')
    .where({ id: companyId, status: 'ATIVA' })
    .whereNull('deleted_at')
    .first('id');
  return Boolean(empresa);
}
