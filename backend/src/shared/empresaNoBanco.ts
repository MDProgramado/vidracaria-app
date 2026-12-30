/**
 * Leva a empresa do contexto (`asyncContext`) até o banco, como `app.company_id`.
 *
 * Regras que este arquivo cumpre (desenho, seção 7.5):
 * - Nenhum `SET` fora de transação. Usamos `set_config(..., true)`, que vale só
 *   até o fim da transação. Assim nada passa para a próxima requisição que pegar
 *   a mesma conexão do pool.
 * - Consulta solta com empresa no contexto vira uma transação curta:
 *   `BEGIN; set_config`, a consulta, `COMMIT`. Em erro, `ROLLBACK`.
 * - Transação aberta pelo código (`db.transaction`) recebe o `set_config` logo
 *   depois do `BEGIN`.
 * - A conexão só fica presa durante o trabalho no banco. Entre duas consultas
 *   da mesma requisição ela volta para o pool.
 * - Transação sempre fechada, inclusive em erro. Se nem o `ROLLBACK` funcionar,
 *   a conexão é marcada como descartada e o pool não a entrega de novo.
 * - Sem empresa no contexto, a consulta segue como antes.
 */
import type { Knex } from 'knex';
import { companyIdDoContexto } from './companyContext';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INSTALADO = Symbol('empresaNoBanco');

interface ConexaoPg {
  query(sql: string, valores?: unknown[]): Promise<unknown>;
  // Marca usada pelo pool do Knex: conexão marcada não é entregue de novo.
  __knex__disposed?: string;
}

type Callback = (runner: Runner, params?: unknown) => Promise<unknown>;

interface Runner {
  builder: { _connection?: unknown };
  connection?: unknown;
  client: ClienteKnex;
  ensureConnection(cb: Callback, params?: unknown): Promise<unknown>;
}

interface TransacaoKnex {
  begin(conn: ConexaoPg): Promise<unknown>;
}

interface ClienteKnex {
  dialect?: string;
  [INSTALADO]?: boolean;
  acquireConnection(): Promise<ConexaoPg>;
  releaseConnection(conn: ConexaoPg): Promise<unknown>;
  runner(builder: unknown): Runner;
  transaction(...args: unknown[]): TransacaoKnex;
}

function conferirUuid(companyId: string): void {
  if (!UUID.test(companyId)) {
    throw new Error('Empresa inválida para o banco');
  }
}

/** O comando que abre a transação curta. O id vai no texto, então precisa ser UUID. */
export function sqlDaEmpresa(companyId: string): string {
  conferirUuid(companyId);
  return `BEGIN; SELECT set_config('app.company_id', '${companyId}', true)`;
}

/** Fecha a transação. Se não der, a conexão não pode voltar a ser usada. */
async function desfazer(conn: ConexaoPg): Promise<void> {
  try {
    await conn.query('ROLLBACK');
  } catch (erro) {
    conn.__knex__disposed = `ROLLBACK falhou: ${(erro as Error).message}`;
  }
}

async function rodarComEmpresa(
  runner: Runner,
  companyId: string,
  cb: Callback,
  params: unknown,
): Promise<unknown> {
  const sql = sqlDaEmpresa(companyId);
  const conn = await runner.client.acquireConnection();
  try {
    await conn.query(sql);
    runner.connection = conn;
    const resultado = await cb(runner, params);
    await conn.query('COMMIT');
    return resultado;
  } catch (erro) {
    await desfazer(conn);
    throw erro;
  } finally {
    await runner.client.releaseConnection(conn);
  }
}

/** Instala os dois ganchos na instância (não no protótipo) e devolve a mesma instância. */
export function instalarEmpresaNoBanco(knex: Knex): Knex {
  const client = knex.client as unknown as ClienteKnex;
  if (client.dialect !== 'postgresql' || client[INSTALADO]) {
    return knex;
  }
  client[INSTALADO] = true;

  const runnerOriginal = client.runner;
  client.runner = function (this: ClienteKnex, builder: unknown): Runner {
    const runner = runnerOriginal.call(this, builder);
    const ensureOriginal = runner.ensureConnection;
    runner.ensureConnection = function (this: Runner, cb: Callback, params?: unknown) {
      const companyId = companyIdDoContexto();
      if (!companyId || this.builder._connection || this.connection) {
        return ensureOriginal.call(this, cb, params);
      }
      return rodarComEmpresa(this, companyId, cb, params);
    };
    return runner;
  };

  const transacaoOriginal = client.transaction;
  client.transaction = function (this: ClienteKnex, ...args: unknown[]): TransacaoKnex {
    const companyId = companyIdDoContexto();
    // Confere antes de criar a transação: depois de criada, ela já pede a
    // conexão e roda o BEGIN, e um erro aqui a deixaria aberta.
    if (companyId) conferirUuid(companyId);
    const trx = transacaoOriginal.apply(this, args);
    if (companyId) {
      const beginOriginal = trx.begin;
      trx.begin = async function (this: TransacaoKnex, conn: ConexaoPg) {
        const resultado = await beginOriginal.call(this, conn);
        try {
          await conn.query("SELECT set_config('app.company_id', $1, true)", [companyId]);
        } catch (erro) {
          await desfazer(conn);
          throw erro;
        }
        return resultado;
      };
    }
    return trx;
  };

  return knex;
}
