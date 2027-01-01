/**
 * Etapa 6 (seção 7.4 do desenho): "As sequências globais ficam no banco até o
 * fim do projeto e são removidas numa migration final." A numeração de cada
 * empresa vem de company_counters desde a etapa 2d1.
 */
import crypto from 'node:crypto';
import db from '../../config/database';
import { runAsCompany } from '../../shared/companyContext';
import { clientsService } from '../../modules/clients/clients.service';
import { budgetService } from '../../modules/budgets/budgets.service';
import { ordersService } from '../../modules/orders/orders.service';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../__tests__/helpers/empresaDeTeste';

const SEQUENCIAS_GLOBAIS = ['budget_number_seq', 'order_number_seq', 'client_code_seq'];

type Salvar = (dados: Record<string, unknown>) => Promise<{ id: string; number: number }>;

describe('sem as sequências globais', () => {
  let companyId: string;

  beforeAll(async () => {
    ({ companyId } = await criarEmpresaDeTeste(`Vidraçaria sem sequências ${Date.now()}`));
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(companyId);
  });

  it('as sequências globais saíram', async () => {
    const { rows } = await db.raw('select sequencename from pg_sequences where schemaname = ?', ['public']);
    const nomes = rows.map((r: { sequencename: string }) => r.sequencename);
    for (const sequencia of SEQUENCIAS_GLOBAIS) expect(nomes).not.toContain(sequencia);
  });

  it('orçamento, OS e cliente continuam numerados por empresa', async () => {
    await runAsCompany(companyId, async () => {
      const cliente = await clientsService.createClient(
        { name: 'Cliente sem sequência', phone: `71${crypto.randomInt(10_000_000, 99_999_999)}`, type: 'PF' } as never,
        '127.0.0.1',
      );
      expect(Number(cliente.code)).toBe(1);

      // O orçamento nasce pela mesma transação que o assistente usa.
      const salvar = (budgetService as unknown as { saveBudgetTransaction: Salvar }).saveBudgetTransaction.bind(budgetService);
      const orcamento = await salvar({ client_id: cliente.id, subtotalNum: 0, parsed: { warnings: [] }, budgetItems: [], defaultValidity: 15 });
      expect(Number(orcamento.number)).toBe(1);

      await db('budgets').where({ id: orcamento.id }).update({ status: 'ENVIADO_AGUARDANDO_APROVACAO' });
      const os = await ordersService.createOrderFromBudget(orcamento.id);
      expect(Number(os.number)).toBe(1);
    });
  });
});
