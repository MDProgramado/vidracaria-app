import { extractQuantityInfo } from '../extractors/extractQuantityInfo';

describe('extractQuantityInfo — quantidade de peças iguais', () => {
  it.each([
    ['2 janelas de correr temperado 6mm 100x100', 2],
    ['3 box temperado 8mm 120x190', 3],
    ['Janela Temperado 6mm Incolor 150x200 2un Sala', 2],
    ['espelho 4mm 100x80 4 unidades', 4],
    ['vidro comum 4mm 50x50 10 peças', 10],
  ])('"%s" => %i', (text, expected) => {
    expect(extractQuantityInfo(text)).toBe(expected);
  });

  it.each([
    'Box temperado 8mm 120x190 2 folhas',
    'box 4 folhas 200x190',
    'Janela 150x120 temperado 6mm',
    'porta 10mm 90x210',
  ])('sem quantidade explícita => 1 ("%s")', (text) => {
    expect(extractQuantityInfo(text)).toBe(1);
  });

  it('ignora valores absurdos', () => {
    expect(extractQuantityInfo('5000 janelas 100x100')).toBe(1);
  });
});
