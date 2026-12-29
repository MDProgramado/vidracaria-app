import type { Knex } from 'knex';
import db from '../config/database';
import { currentCompanyId } from './companyContext';

/**
 * Numeração por empresa (seção 7.4 do desenho): cada empresa conta do 1 o
 * número do orçamento, o da OS e o código do cliente.
 */
export type Contador = 'budget' | 'order' | 'client_code';

/** De onde sai o maior número que a empresa já tem. Os nomes vêm só daqui. */
const ORIGEM: Record<Contador, { tabela: string; coluna: string; erro: string }> = {
  budget: { tabela: 'budgets', coluna: 'number', erro: 'Não foi possível obter o número do orçamento.' },
  order: { tabela: 'work_orders', coluna: 'number', erro: 'Não foi possível obter o número da OS.' },
  client_code: { tabela: 'clients', coluna: 'code', erro: 'Não foi possível obter o código do cliente.' },
};

/**
 * Tira o próximo número da empresa da requisição. Chame dentro da mesma
 * transação que grava o registro: a linha do contador fica travada até o fim
 * dela, e duas gravações ao mesmo tempo nunca recebem o mesmo número. Se a
 * transação for desfeita, o número volta.
 *
 * O número nunca fica abaixo do maior que a empresa já tem, inclusive os
 * apagados. Assim, a empresa que já tinha números continua de onde estava.
 */
export async function proximoNumero(nome: Contador, conn: Knex | Knex.Transaction = db): Promise<number> {
  const companyId = currentCompanyId();
  const { tabela, coluna, erro } = ORIGEM[nome];
  const res = await conn.raw(
    `INSERT INTO company_counters (company_id, name, value)
     VALUES (?, ?, (SELECT COALESCE(MAX(${coluna}), 0) + 1 FROM ${tabela} WHERE company_id = ?))
     ON CONFLICT (company_id, name)
     DO UPDATE SET value = GREATEST(company_counters.value + 1, EXCLUDED.value), updated_at = now()
     RETURNING value`,
    [companyId, nome, companyId],
  );
  const valor = Number(res?.rows?.[0]?.value);
  if (!Number.isInteger(valor)) throw new Error(erro);
  return valor;
}
