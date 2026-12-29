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
 * ignorados. Um id que não é UUID também conta como "não encontrado", para
 * não chegar ao banco. Se algum faltar, o controller responde 404.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function conferirMembros(ids: unknown[]): Promise<void> {
  const preenchidos = ids.filter((id) => id !== null && id !== undefined && id !== '');
  if (preenchidos.length === 0) return;
  if (preenchidos.some((id) => typeof id !== 'string' || !UUID.test(id))) {
    throw new Error('Membro da equipe não encontrado.');
  }
  const distintos = [...new Set(preenchidos as string[])];
  const achados = await scoped('team_members').whereIn('id', distintos).select('id');
  if (achados.length !== distintos.length) {
    throw new Error('Membro da equipe não encontrado.');
  }
}
