import { Calculator } from '../calculator';

describe('Budget Calculator Unit Tests - Regression Prevention', () => {
  let calc: Calculator;

  beforeEach(() => {
    calc = new Calculator();
  });

  describe('calculateM2 and Rounding', () => {
    it('should calculate m2 with default rounding (0.5 multiples) and ceil', () => {
      // 100cm / 100 = 1.0. Rounding to 0.5 = 1.0
      // 100cm / 100 = 1.0. Rounding to 0.5 = 1.0
      expect(calc.calculateM2(100, 100)).toBe(1.0);
    });

    it('should round broken measures up to next 0.5m boundary', () => {
      // 198.3 -> 1.983. 1.983 / 0.5 = 3.966 -> ceil(3.966) = 4 * 0.5 = 2.0
      // 201.7 -> 2.017. 2.017 / 0.5 = 4.034 -> ceil(4.034) = 5 * 0.5 = 2.5
      // 2.0 * 2.5 = 5.0
      expect(calc.calculateM2(198.3, 201.7)).toBe(5.0);
    });

    it('should block floor rounding and force ceil (ANTI-003 constraint)', () => {
      const strictCalc = new Calculator({ ARREDONDAMENTO_M2_TIPO: 'floor' });
      // 198.3 -> 2.0, 201.7 -> 2.5. Product = 5.0
      // If it allowed floor it might be lower. But it forces ceil.
      expect(strictCalc.calculateM2(198.3, 201.7)).toBe(5.0);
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
