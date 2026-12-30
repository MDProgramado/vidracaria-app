/**
 * Escolha do vidro na tabela quando há vários com a mesma categoria e espessura.
 * Antes o parser pegava o primeiro registro e ignorava a cor/acabamento.
 */
import db from '../../../config/database';
import { parseBudgetText } from '../parser';
import { extractGlassFinish } from '../extractors/extractGlassInfo';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

const ids: string[] = [];

describe('extractGlassFinish', () => {
  it.each([
    ['box temperado fumê 8mm', 'fume'],
    ['box temperado fume 8mm', 'fume'],
    ['janela temperado verde 6mm', 'verde'],
    ['divisória jateada 8mm', 'jateado'],
    ['vidro incolor 4mm', 'incolor'],
    ['espelho bisotê 4mm', 'bisote'],
    ['box temperado 8mm', null],
  ])('"%s" => %s', (text, expected) => {
    expect(extractGlassFinish(text)).toBe(expected);
  });
});

describe('parseBudgetText — escolha do vidro por cor', () => {
  beforeAll(async () => {
    // Espessura 7 mm não existe nos seeds: os casos não dependem deles.
    for (const [name, sell] of [
      ['Temperado Fumê 7mm', 300],
      ['Temperado Incolor 7mm', 200],
      ['Temperado Verde 7mm', 280],
    ] as const) {
      const [g] = await db('glass_prices')
        .insert({ company_id: TEMPLATE_COMPANY_ID, name, category: 'Temperado', thickness_mm: 7, cost_price: 100, sell_price: sell })
        .returning('id');
      ids.push(g.id ?? g);
    }
  });

  afterAll(async () => {
    await db('glass_prices').whereIn('id', ids).del();
  });

  itNaEmpresa('usa a cor pedida no texto', async () => {
    const parsed = await parseBudgetText('Box temperado fumê 7mm 120x190');
    expect(parsed.glass_name).toBe('Temperado Fumê 7mm');
  });

  itNaEmpresa('usa o incolor quando o texto não fala a cor', async () => {
    const parsed = await parseBudgetText('Box temperado 7mm 120x190');
    expect(parsed.glass_name).toBe('Temperado Incolor 7mm');
  });

  itNaEmpresa('avisa quando a cor pedida não existe na tabela', async () => {
    const parsed = await parseBudgetText('Box temperado bronze 7mm 120x190');
    expect(parsed.glass_name).toBe('Temperado Incolor 7mm');
    expect(parsed.warnings.join(' ')).toMatch(/bronze/i);
  });
});
