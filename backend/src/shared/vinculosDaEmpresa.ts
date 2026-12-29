import { scoped } from './companyScope';

/**
 * Confere que o orçamento e a OS que vieram no corpo da requisição são da
 * empresa de quem está logado. Se não forem, o erro vira 404 no controller,
 * como se o id não existisse (seção 9 do desenho).
 */
export async function conferirVinculo(budgetId?: string | null, orderId?: string | null): Promise<void> {
  if (budgetId && !(await scoped('budgets').where('id', budgetId).first())) {
    throw new Error('Orçamento não encontrado.');
  }
  if (orderId && !(await scoped('work_orders').where('id', orderId).first())) {
    throw new Error('Ordem de serviço não encontrada.');
  }
}

/**
 * Confere que os membros da equipe que vieram no corpo da requisição são da
 * empresa de quem está logado, com uma consulta só. Valores vazios são
 * ignorados. Se algum faltar, o controller responde 404.
 */
export async function conferirMembros(ids: Array<string | null | undefined>): Promise<void> {
  const distintos = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (distintos.length === 0) return;
  const achados = await scoped('team_members').whereIn('id', distintos).select('id');
  if (achados.length !== distintos.length) {
    throw new Error('Membro da equipe não encontrado.');
  }
}
