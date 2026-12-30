import {
  recordInteraction,
  recordFeedback,
  getLearningContext,
  getErrorStats,
  errorToFactor,
} from '../aiLearning.service';
import { itNaEmpresa } from '../../__tests__/helpers/empresaDeTeste';

jest.mock('../../config/database', () => {
  const dbMock = jest.fn();
  dbMock.mockImplementation(() => mockChain());
  (dbMock as any).raw = jest.fn((_sql: string, args: any[]) => args[0]);
  (dbMock as any).fn = { now: jest.fn(() => 'now()') };
  return { __esModule: true, default: dbMock };
});

import mockDbUntyped from '../../config/database';
const mockDb = mockDbUntyped as unknown as jest.Mock;

/** Fila de resultados consumidos pelas "consultas" do Knex mockado. */
const mockQueue: any[] = [];

/** Híbrido: encadeável (query builder) e awaitable (promise). */
function mockChain() {
  const chain: any = {
    then(onFulfilled: any) {
      return Promise.resolve(mockQueue.shift() ?? []).then(onFulfilled);
    },
    catch(cb: any) {
      return Promise.resolve().catch(cb);
    },
    finally(cb: any) {
      return Promise.resolve().finally(cb);
    },
  };
  const chained = () => jest.fn(() => chain);
  chain.insert = chained();
  chain.where = chained();
  chain.whereIn = chained();
  chain.whereNotNull = chained();
  chain.orderBy = chained();
  chain.limit = chained();
  chain.select = chained();
  chain.count = chained();
  chain.groupBy = chained();
  chain.orderByRaw = chained();
  chain.returning = jest.fn(() => Promise.resolve(mockQueue.shift() ?? []));
  chain.first = jest.fn(() => Promise.resolve(mockQueue.shift()));
  chain.update = jest.fn(() => Promise.resolve(1));
  return chain;
}

describe('aiLearning.service', () => {
  beforeEach(() => {
    mockQueue.length = 0;
    mockDb.mockClear();
    ((mockDb as any).raw as jest.Mock).mockClear();
  });

  describe('recordInteraction', () => {
    itNaEmpresa('should insert the interaction and return its id', async () => {
      mockQueue.push([{ id: 'log-abc' }]);

      const result = await recordInteraction({
        interactionText: 'Box 8mm 200x200',
        extractedParams: { tipo_vidro: 'Temperado', espessura_mm: 8 },
        suggestedPrices: {
          vidro_price_per_m2: 400,
          accessory_prices: {},
          labor_price: 350,
          confidence: 'high',
        },
        confidence: 'high',
      });

      expect(result).toEqual({ id: 'log-abc' });
      expect(mockDb).toHaveBeenCalledWith('ai_learning_logs');
      const insertCall = (mockDb as jest.Mock).mock.results[0].value.insert;
      expect(insertCall).toHaveBeenCalledWith(
        expect.objectContaining({
          interaction_text: 'Box 8mm 200x200',
          confidence: 'high',
          feedback: 'AJUSTADO',
          suggested_prices: expect.stringContaining('"vidro_price_per_m2":400'),
        })
      );
    });

    itNaEmpresa('should return null when the insert fails', async () => {
      // Faz o returning rejeitar (falha silenciosa do serviço).
      const failingChain = mockChain();
      failingChain.returning = () => Promise.reject(new Error('db down'));
      mockDb.mockImplementationOnce(() => failingChain);

      const result = await recordInteraction({ interactionText: 'x' });
      expect(result).toBeNull();
    });
  });

  describe('recordFeedback', () => {
    itNaEmpresa('should compute error_delta and update the log', async () => {
      // 1º consulta: recupera o log com suggested_prices.
      mockQueue.push({
        id: 'log-abc',
        suggested_prices: JSON.stringify({
          vidro_price_per_m2: 400,
          accessory_prices: {},
          labor_price: 350,
        }),
        feedback_type: null,
      });

      await recordFeedback(
        'log-abc',
        {
          vidro_price_per_m2: 380,
          accessory_prices: {},
          labor_price: 350,
          confidence: 'high',
        },
        'adjusted'
      );

      const updateCall = (mockDb as jest.Mock).mock.results[1].value.update;
      expect(updateCall).toHaveBeenCalledWith(
        expect.objectContaining({
          feedback_type: 'adjusted',
          error_delta: expect.closeTo(-5, 2),
        })
      );
    });

    itNaEmpresa('should not update when the log does not exist', async () => {
      mockQueue.push(undefined);

      await recordFeedback(
        'log-inexistente',
        { vidro_price_per_m2: 300, accessory_prices: {}, labor_price: 0, confidence: 'medium' },
        'accepted'
      );

      const updateCall = (mockDb as jest.Mock).mock.results[0].value.update;
      expect(updateCall).not.toHaveBeenCalled();
    });
  });

  describe('getLearningContext', () => {
    itNaEmpresa('should aggregate examples and mean error by product', async () => {
      const now = Date.now();
      mockQueue.push([
        {
          id: '1',
          interaction_text: 'Box temperado 8mm',
          search_text: 'Box temperado 8mm',
          extracted_params: JSON.stringify({ tipo_vidro: 'Temperado', espessura_mm: 8 }),
          suggested_prices: JSON.stringify({ vidro_price_per_m2: 400 }),
          final_prices: JSON.stringify({ vidro_price_per_m2: 380 }),
          feedback_type: 'adjusted',
          created_at: new Date(now - 5000).toISOString(),
        },
        {
          id: '2',
          interaction_text: 'Box temperado 8mm (aceito)',
          search_text: 'Box temperado 8mm',
          extracted_params: JSON.stringify({ tipo_vidro: 'Temperado', espessura_mm: 8 }),
          suggested_prices: JSON.stringify({ vidro_price_per_m2: 400 }),
          final_prices: JSON.stringify({ vidro_price_per_m2: 400 }),
          feedback_type: 'accepted',
          created_at: new Date(now).toISOString(),
        },
      ]);

      const context = await getLearningContext({ tipo_vidro: 'Temperado', espessura_mm: 8 });

      expect(context.exemplos).toHaveLength(2);
      // 400 -> 380 = -5% e 400 -> 400 = 0%
      expect(context.erroMedio).toBeCloseTo(-2.5, 1);
      expect(context.porProduto).toHaveLength(1);
      expect(context.porProduto[0].chave).toBe('temperado_8mm');
      expect(context.porProduto[0].erroMedio).toBeCloseTo(-2.5, 1);
      expect(context.porProduto[0].vezes).toBe(2);
    });

    itNaEmpresa('should return empty context when there are no rows', async () => {
      mockQueue.push([]);

      const context = await getLearningContext();
      expect(context).toEqual({ exemplos: [], erroMedio: 0, porProduto: [] });
    });
  });

  describe('getErrorStats', () => {
    itNaEmpresa('should compute totals, acceptance rate and error by product', async () => {
      // 1. total de interações
      mockQueue.push({ total: 4 });
      // 2. contagem por feedback_type
      mockQueue.push([
        { feedback_type: 'accepted', qtd: 2 },
        { feedback_type: 'adjusted', qtd: 1 },
        { feedback_type: 'rejected', qtd: 1 },
      ]);
      // 3. erros registrados
      mockQueue.push([
        {
          extracted_params: JSON.stringify({ tipo_vidro: 'Temperado', espessura_mm: 8 }),
          error_delta: -5,
        },
        {
          extracted_params: JSON.stringify({ tipo_vidro: 'Temperado', espessura_mm: 8 }),
          error_delta: -3,
        },
      ]);
      // 4. confiança
      mockQueue.push({ confidence: 'medium', qtd: 3 });

      const stats = await getErrorStats();

      expect(stats.total_interacoes).toBe(4);
      expect(stats.taxa_aceitacao).toBe(50); // 2/4
      expect(stats.erro_medio_geral).toBeCloseTo(-4, 1);
      expect(stats.erro_medio_por_produto).toHaveLength(1);
      expect(stats.erro_medio_por_produto[0].erroMedio).toBeCloseTo(-4, 1);
      expect(stats.confianca_media).toBe('medium');
    });
  });

  describe('errorToFactor', () => {
    it('should reduce the factor when error is negative', () => {
      expect(errorToFactor(-5)).toBeCloseTo(0.95, 2);
    });
    it('should increase the factor when error is positive', () => {
      expect(errorToFactor(10)).toBeCloseTo(1.1, 2);
    });
    it('should keep factor at 1 when no error', () => {
      expect(errorToFactor(0)).toBe(1);
    });
  });
});