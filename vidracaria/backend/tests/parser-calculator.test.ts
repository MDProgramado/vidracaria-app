import { extractProductType, extractMeasures, extractGlassType, extractLaborRequest } from '../src/modules/budgets/parser';
import { Calculator } from '../src/modules/budgets/calculator';

// ═══════════════════════════════════════
// TESTES DO PARSER DE ORÇAMENTO
// ═══════════════════════════════════════

describe('Parser - extractProductType', () => {
  test('Box 4 folhas extraído corretamente', () => {
    const result = extractProductType('Box 4 folhas 200x200 temperado 8mm com instalação');
    expect(result).not.toBeNull();
    expect(result!.type).toBe('BOX');
    expect(result!.subtype).toBe('CORRER_4F');
  });

  test('Janela 2 folhas extraída corretamente', () => {
    const result = extractProductType('Janela 2,50 x 2,40 comum 6mm');
    expect(result).not.toBeNull();
    expect(result!.type).toBe('JANELA');
  });

  test('Porta de correr extraída corretamente', () => {
    const result = extractProductType('Porta de correr 2.10x2.10 temperado 10mm');
    expect(result).not.toBeNull();
    expect(result!.type).toBe('PORTA');
    expect(result!.subtype).toBe('CORRER_1F');
  });

  test('Box de canto extraído corretamente', () => {
    const result = extractProductType('Box de canto temperado 8mm 90x90');
    expect(result).not.toBeNull();
    expect(result!.type).toBe('BOX');
    expect(result!.subtype).toBe('CANTO');
  });

  test('Espelho extraído corretamente', () => {
    const result = extractProductType('Espelho 100x80 cm');
    expect(result).not.toBeNull();
    expect(result!.type).toBe('ESPELHO');
  });

  test('Sacada/envidraçamento extraído corretamente', () => {
    const result = extractProductType('Envidraçamento de sacada 300x250');
    expect(result).not.toBeNull();
    expect(result!.type).toBe('SACADA');
  });

  test('Guarda-corpo extraído', () => {
    const result = extractProductType('Guarda corpo de vidro 200x110');
    expect(result).not.toBeNull();
    expect(result!.type).toBe('GUARDA_CORPO');
  });

  test('Texto ambíguo retorna null', () => {
    const result = extractProductType('vidro qualquer');
    expect(result).toBeNull();
  });

  test('Texto completamente irrelevante retorna null', () => {
    const result = extractProductType('preciso de um orçamento');
    expect(result).toBeNull();
  });
});

describe('Parser - extractMeasures', () => {
  test('200x200 em cm', () => {
    const result = extractMeasures('Box 4 folhas 200x200 temperado 8mm');
    expect(result.width).toBe(200);
    expect(result.height).toBe(200);
  });

  test('2,50 x 2,40 em metros (formato brasileiro)', () => {
    const result = extractMeasures('Janela 2,50 x 2,40 comum 6mm');
    expect(result.width).toBe(250);
    expect(result.height).toBe(240);
  });

  test('2.10x2.10 em metros (ponto decimal)', () => {
    const result = extractMeasures('Porta de correr 2.10x2.10 temperado 10mm');
    expect(result.width).toBe(210);
    expect(result.height).toBe(210);
  });

  test('Medidas em metros pequenas (1.50x1.20)', () => {
    const result = extractMeasures('Janela 1.50x1.20');
    expect(result.width).toBe(150);
    expect(result.height).toBe(120);
  });

  test('Sem medidas retorna null', () => {
    const result = extractMeasures('vidro qualquer temperado');
    expect(result.width).toBeNull();
    expect(result.height).toBeNull();
  });
});

describe('Parser - extractGlassType', () => {
  test('Temperado 8mm', () => {
    const result = extractGlassType('Box 200x200 temperado 8mm');
    expect(result.category).toBe('Temperado');
    expect(result.thickness).toBe(8);
  });

  test('Comum 6mm', () => {
    const result = extractGlassType('Janela 250x240 comum 6mm');
    expect(result.category).toBe('Comum');
    expect(result.thickness).toBe(6);
  });

  test('Laminado 10mm', () => {
    const result = extractGlassType('Porta laminado 10mm');
    expect(result.category).toBe('Laminado');
    expect(result.thickness).toBe(10);
  });

  test('Sem tipo definido retorna null para category', () => {
    const result = extractGlassType('Box 200x200 8mm');
    expect(result.category).toBeNull();
    expect(result.thickness).toBe(8);
  });

  test('Sem espessura retorna null para thickness', () => {
    const result = extractGlassType('Box temperado 200x200');
    expect(result.category).toBe('Temperado');
    expect(result.thickness).toBeNull();
  });
});

describe('Parser - extractLaborRequest', () => {
  test('Detecta "com instalação"', () => {
    expect(extractLaborRequest('Box 200x200 temperado 8mm com instalação')).toBe(true);
  });

  test('Detecta "instalado"', () => {
    expect(extractLaborRequest('Vidro temperado 8mm 200x200 instalado')).toBe(true);
  });

  test('Detecta "mão de obra"', () => {
    expect(extractLaborRequest('Janela 250x240 mão de obra incluída')).toBe(true);
  });

  test('Sem menção retorna false', () => {
    expect(extractLaborRequest('Box 200x200 temperado 8mm')).toBe(false);
  });
});

// ═══════════════════════════════════════
// TESTES DA CALCULADORA
// ═══════════════════════════════════════

describe('Calculator - calculateM2', () => {
  test('200cm x 200cm = 4.00 m²', () => {
    const calc = new Calculator();
    expect(calc.calculateM2(200, 200)).toBe(4.00);
  });

  test('ANTI-003: 199cm x 199cm arredonda para CIMA', () => {
    const calc = new Calculator();
    const result = calc.calculateM2(199, 199);
    // REG-002: 199 cm já é múltiplo de 0,5 cm => 1.99 x 1.99 = 3.9601 m²
    // ceil em 2 casas => 3.97 (nunca 3.96)
    expect(result).toBe(3.97);
    expect(result).toBeGreaterThanOrEqual(1.99 * 1.99);
  });

  test('198.3cm x 201.7cm arredonda para CIMA', () => {
    const calc = new Calculator();
    const result = calc.calculateM2(198.3, 201.7);
    // Resultado deve ser >= do que o valor real para proteger a vidraçaria
    const realM2 = (198.3 / 100) * (201.7 / 100); // ~3.9997
    expect(result).toBeGreaterThanOrEqual(realM2);
  });

  test('100cm x 100cm = 1.00 m²', () => {
    const calc = new Calculator();
    expect(calc.calculateM2(100, 100)).toBe(1.00);
  });

  test('ANTI-003: Força ceil quando configurado como floor', () => {
    const calc = new Calculator({ ARREDONDAMENTO_M2_TIPO: 'floor' });
    // Internamente deve forçar ceil e logar warning
    const result = calc.calculateM2(199, 199);
    expect(result).toBe(3.97);
  });
});

describe('Calculator - applyDiscount', () => {
  test('Desconto PERCENT: 10% de 1000 = 900', () => {
    const calc = new Calculator();
    expect(calc.applyDiscount(1000, 'PERCENT', 10)).toBe(900);
  });

  test('Desconto FIXED: R$50 de 1000 = 950', () => {
    const calc = new Calculator();
    expect(calc.applyDiscount(1000, 'FIXED', 50)).toBe(950);
  });

  test('Sem desconto retorna subtotal', () => {
    const calc = new Calculator();
    expect(calc.applyDiscount(1000, null, null)).toBe(1000);
  });

  test('Desconto PERCENT: 100% = 0', () => {
    const calc = new Calculator();
    expect(calc.applyDiscount(500, 'PERCENT', 100)).toBe(0);
  });
});

describe('Calculator - calculateMargin', () => {
  test('Margem de ((380 - 180) / 380) * 100 = 52.63%', () => {
    const calc = new Calculator();
    const margin = calc.calculateMargin(180, 380);
    expect(margin).toBeCloseTo(52.63, 1);
  });

  test('Margem com custo zero', () => {
    const calc = new Calculator();
    const margin = calc.calculateMargin(0, 100);
    expect(margin).toBe(100);
  });

  test('Margem com venda zero', () => {
    const calc = new Calculator();
    const margin = calc.calculateMargin(100, 0);
    expect(margin).toBe(0);
  });
});

describe('Calculator - calculateLinearMeter', () => {
  test('200cm x 200cm = 8m linear', () => {
    const calc = new Calculator();
    expect(calc.calculateLinearMeter(200, 200)).toBe(8);
  });

  test('100cm x 50cm = 3m linear', () => {
    const calc = new Calculator();
    expect(calc.calculateLinearMeter(100, 50)).toBe(3);
  });
});

// ═══════════════════════════════════════
// TESTES DE CÁLCULO DE CHAPAS
// ═══════════════════════════════════════
describe('Cálculo de chapas (lógica de compras)', () => {
  test('m² total 8.40, margem 10%, chapa 5m² → 2 chapas', () => {
    const m2Total = 8.40;
    const margem = 1.10;
    const chapaM2 = 5;
    const m2ComMargem = m2Total * margem; // 9.24
    const chapas = Math.ceil(m2ComMargem / chapaM2); // ceil(9.24/5) = ceil(1.848) = 2
    expect(chapas).toBe(2);
  });

  test('m² total 4.00, margem 10%, chapa 5m² → 1 chapa', () => {
    const m2Total = 4.00;
    const margem = 1.10;
    const chapaM2 = 5;
    const m2ComMargem = m2Total * margem; // 4.40
    const chapas = Math.ceil(m2ComMargem / chapaM2); // ceil(4.40/5) = ceil(0.88) = 1
    expect(chapas).toBe(1);
  });
});
