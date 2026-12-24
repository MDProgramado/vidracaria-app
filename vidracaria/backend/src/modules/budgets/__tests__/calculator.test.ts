import { Calculator } from '../calculator';

describe('Budget Calculator Unit Tests - Regression Prevention', () => {
  let calc: Calculator;

  beforeEach(() => {
    calc = new Calculator();
  });

  describe('calculateM2 and Rounding', () => {
    it('should calculate m2 with default rounding (0.5 cm multiples) and ceil', () => {
      // 100cm x 100cm = 1.00 m²
      expect(calc.calculateM2(100, 100)).toBe(1.0);
    });

    it('should round each side up to the next 0.5 cm (REG-002)', () => {
      // REG-002: medidas lineares arredondadas para o múltiplo de 0,5 cm.
      // 198.3 -> 198.5 cm; 201.7 -> 202.0 cm
      // 1.985 * 2.02 = 4.0097 -> ceil 2 casas = 4.01
      expect(calc.calculateM2(198.3, 201.7)).toBe(4.01);
    });

    it('should not inflate a common box measure (120x190 = 2.28 m²)', () => {
      // Antes o lado era arredondado para 0,5 m: 1.5 x 2.0 = 3.00 m² (31% a mais).
      expect(calc.calculateM2(120, 190)).toBe(2.28);
    });

    it('should honour a configured 5 cm multiple (temperado)', () => {
      const calc5 = new Calculator({ ARREDONDAMENTO_CM: 5 });
      // 118 -> 120 cm; 187 -> 190 cm => 2.28 m²
      expect(calc5.calculateM2(118, 187)).toBe(2.28);
    });

    it('should not add a cent because of floating point noise', () => {
      // 1.1 * 1.3 = 1.4300000000000002 em ponto flutuante
      expect(calc.calculateM2(110, 130)).toBe(1.43);
    });

    it('should block floor rounding and force ceil (ANTI-003 constraint)', () => {
      const strictCalc = new Calculator({ ARREDONDAMENTO_M2_TIPO: 'floor' });
      // 198.5 x 202.0 cm => 4.0097 m² -> ceil = 4.01 (nunca 4.00)
      expect(strictCalc.calculateM2(198.3, 201.7)).toBe(4.01);
    });
  });

  describe('roundedSidesM', () => {
    it('should return the rounded sides in meters', () => {
      expect(calc.roundedSidesM(198.3, 201.7)).toEqual({ width: 1.985, height: 2.02 });
    });
  });

  describe('applyDiscount', () => {
    it('should apply valid PERCENT discount', () => {
      expect(calc.applyDiscount(100, 'PERCENT', 10)).toBe(90);
    });

    it('should apply valid FIXED discount', () => {
      expect(calc.applyDiscount(100, 'FIXED', 15)).toBe(85);
    });

    it('should return subtotal if type or value is null/zero', () => {
      expect(calc.applyDiscount(100, null, 10)).toBe(100);
      expect(calc.applyDiscount(100, 'PERCENT', null)).toBe(100);
      expect(calc.applyDiscount(100, 'PERCENT', 0)).toBe(100);
    });

    it('should allow negative discounts (resulting in addition)', () => {
      // 100 - (-10%) = 110
      expect(calc.applyDiscount(100, 'PERCENT', -10)).toBe(110);
      expect(calc.applyDiscount(100, 'FIXED', -20)).toBe(120);
    });

    it('should process discounts greater than total (resulting in negative totals)', () => {
      expect(calc.applyDiscount(100, 'PERCENT', 150)).toBe(-50);
      expect(calc.applyDiscount(100, 'FIXED', 150)).toBe(-50);
    });
  });

  describe('calculateMargin', () => {
    it('should calculate standard margin (cost < sell)', () => {
      // Cost 50, Sell 100 => (100-50)/100 = 50%
      expect(calc.calculateMargin(50, 100)).toBe(50);
    });

    it('should handle zero cost', () => {
      // Cost 0, Sell 100 => (100-0)/100 = 100%
      expect(calc.calculateMargin(0, 100)).toBe(100);
    });

    it('should handle division by zero (zero sell)', () => {
      // Cost 50, Sell 0 => should avoid throwing error, returns 0 by current implementation
      expect(calc.calculateMargin(50, 0)).toBe(0);
    });

    it('should handle negative margin (cost > sell)', () => {
      // Cost 150, Sell 100 => (100-150)/100 = -50%
      expect(calc.calculateMargin(150, 100)).toBe(-50);
    });
  });
});
