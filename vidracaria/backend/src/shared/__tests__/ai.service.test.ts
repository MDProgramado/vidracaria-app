import { suggestPrices, ExtractedParams } from '../ai.service';

jest.mock('../aiLearning.service', () => ({
  recordInteraction: jest.fn().mockResolvedValue({ id: 'log-id' }),
  getLearningContext: jest.fn(),
  errorToFactor: jest.fn((errorMedioPct: number) => 1 + errorMedioPct / 100),
}));

import { getLearningContext } from '../aiLearning.service';
const mockGetLearningContext = getLearningContext as jest.Mock;

describe('AiService - suggestPrices', () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.OPENROUTER_API_KEY;
  const originalProvider = process.env.AI_PROVIDER;

  const extractedParams: ExtractedParams = {
    tipo_produto: 'BOX',
    tipo_vidro: 'Temperado',
    espessura_mm: 8,
    largura_cm: 150,
    altura_cm: 200,
    acessorios_extra: ['Puxador Cromado', 'Silicone Transparente'],
    inclui_mao_de_obra: true,
  };

  const missingItems = ['Temperado 8mm', 'Puxador Cromado', 'Mão de obra'];

  function mockOpenRouter(content: string, ok = true) {
    global.fetch = jest.fn().mockResolvedValue({
      ok,
      json: async () => ({
        choices: [{ message: { content } }],
      }),
    }) as any;
  }

  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = 'sk-test-key';
    process.env.AI_PROVIDER = 'openrouter';
    // Por padrão, sem histórico de aprendizado: não altera os preços sugeridos.
    mockGetLearningContext.mockResolvedValue({ exemplos: [], erroMedio: 0, porProduto: [] });
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.OPENROUTER_API_KEY = originalKey;
    process.env.AI_PROVIDER = originalProvider;
    mockGetLearningContext.mockReset();
  });

  it('should return null when AI_PROVIDER is not openrouter', async () => {
    global.fetch = jest.fn() as any;
    process.env.AI_PROVIDER = 'openai';
    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('should return null when no OpenRouter API key is set', async () => {
    global.fetch = jest.fn() as any;
    delete process.env.OPENROUTER_API_KEY;
    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).toBeNull();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('should return a suggestion from OpenRouter with profile factor applied', async () => {
    mockOpenRouter(
      JSON.stringify({
        vidro_price_per_m2: 400,
        accessory_prices: { 'Puxador Cromado': 38 },
        labor_price: 350,
        confidence: 'high',
      })
    );

    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).not.toBeNull();
    expect(result!.vidro_price_per_m2).toBe(400);
    expect(result!.accessory_prices['Puxador Cromado']).toBe(38);
    expect(result!.labor_price).toBe(350);
    expect(result!.confidence).toBe('high');
    expect(result!.log_id).toBe('log-id');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('should fetch learning context before calling the AI', async () => {
    mockOpenRouter(
      JSON.stringify({ vidro_price_per_m2: 300, accessory_prices: {}, labor_price: 0, confidence: 'medium' })
    );

    await suggestPrices(extractedParams, missingItems);
    expect(mockGetLearningContext).toHaveBeenCalledWith(extractedParams);
  });

  it('should send extracted params, missing items and market prices in the prompt', async () => {
    mockOpenRouter(
      JSON.stringify({ vidro_price_per_m2: 300, accessory_prices: {}, labor_price: 0, confidence: 'medium' })
    );

    await suggestPrices(extractedParams, missingItems);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');

    const body = JSON.parse((init as any).body);
    const userContent: string = body.messages[1].content;
    expect(userContent).toContain(JSON.stringify(extractedParams));
    expect(userContent).toContain(JSON.stringify(missingItems));
    expect(userContent).toContain('"vidros"');
    expect(userContent).toContain('"temperado_8mm"');
  });

  it('should include learning examples and error guidance in the prompt', async () => {
    mockGetLearningContext.mockResolvedValue({
      exemplos: [
        {
          descricao: 'Box temperado 8mm',
          sugerido: 400,
          final: 380,
          feedback: 'adjusted',
          erroPct: -5,
        },
        {
          descricao: 'Janela comum 6mm',
          sugerido: 140,
          final: 140,
          feedback: 'accepted',
          erroPct: 0,
        },
      ],
      erroMedio: -2.5,
      porProduto: [],
    });

    mockOpenRouter(
      JSON.stringify({ vidro_price_per_m2: 400, accessory_prices: {}, labor_price: 0, confidence: 'high' })
    );

    await suggestPrices(extractedParams, missingItems);

    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    const body = JSON.parse((init as any).body);
    const userContent: string = body.messages[1].content;

    expect(userContent).toContain('HISTÓRICO DE APRENDIZADO');
    expect(userContent).toContain('Box temperado 8mm');
    expect(userContent).toContain('você sugeriu R$ 400.00');
    expect(userContent).toContain('erro -5%');
    expect(userContent).toContain('Erro médio observado: -2.5%');
    // erro médio negativo => a IA tende a sugerir acima => deve reduzir.
    expect(userContent).toContain('ACIMA');
  });

  it('should apply the learning error factor to suggestion prices', async () => {
    // Erro médio negativo (-5%): a IA tende a sugerir acima, fator = 0.95.
    mockGetLearningContext.mockResolvedValue({
      exemplos: [],
      erroMedio: -5,
      porProduto: [],
    });

    mockOpenRouter(
      JSON.stringify({ vidro_price_per_m2: 300, accessory_prices: {}, labor_price: 100, confidence: 'medium' })
    );

    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).not.toBeNull();
    expect(result!.vidro_price_per_m2).toBe(285); // 300 * 0.95
    expect(result!.labor_price).toBe(95); // 100 * 0.95
  });

  it('should apply premium profile factor to OpenRouter suggestions', async () => {
    mockOpenRouter(
      JSON.stringify({
        vidro_price_per_m2: 400,
        accessory_prices: { 'Puxador Cromado': 38 },
        labor_price: 100,
        confidence: 'medium',
      })
    );

    const result = await suggestPrices(extractedParams, missingItems, 'PREMIUM');
    expect(result).not.toBeNull();
    // 400 * 1.2 = 480, 38 * 1.2 = 45.6, 100 * 1.2 = 120
    expect(result!.vidro_price_per_m2).toBe(480);
    expect(result!.accessory_prices['Puxador Cromado']).toBeCloseTo(45.6, 2);
    expect(result!.labor_price).toBe(120);
  });

  it('should default confidence to medium when missing', async () => {
    mockOpenRouter(JSON.stringify({ vidro_price_per_m2: 300, accessory_prices: {}, labor_price: 0 }));
    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).not.toBeNull();
    expect(result!.confidence).toBe('medium');
  });

  it('should return null when the network request fails', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network down')) as any;
    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).toBeNull();
  });

  it('should return null when the response is not valid JSON', async () => {
    mockOpenRouter('não é um json válido');
    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).toBeNull();
  });

  it('should return null when OpenRouter responds with HTTP error', async () => {
    mockOpenRouter('{ "error": "rate limit" }', false);
    const result = await suggestPrices(extractedParams, missingItems);
    expect(result).toBeNull();
  });
});