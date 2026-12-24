import { extractPricingInfo } from '../extractors/extractPricingInfo';

describe('extractPricingInfo', () => {
  describe('unit_price_m2', () => {
    it('should extract "550 o metro quadrado"', () => {
      const result = extractPricingInfo('box 120m 550 o metro quadrado');
      expect(result.unit_price_m2).toBe(550);
    });

    it('should extract "550 reais por metro quadrado"', () => {
      const result = extractPricingInfo('box 550 reais por metro quadrado');
      expect(result.unit_price_m2).toBe(550);
    });

    it('should extract "R$ 550/m²"', () => {
      const result = extractPricingInfo('orçamento R$ 550/m²');
      expect(result.unit_price_m2).toBe(550);
    });

    it('should extract "1200 o metro quadrado" (4 digits)', () => {
      const result = extractPricingInfo('janela 1200 o metro quadrado');
      expect(result.unit_price_m2).toBe(1200);
    });

    it('should extract decimal "550,50 o metro quadrado"', () => {
      const result = extractPricingInfo('box 550,50 o metro quadrado');
      expect(result.unit_price_m2).toBe(550.5);
    });
  });

  describe('total_area_m2', () => {
    it('should extract "120 m²"', () => {
      const result = extractPricingInfo('box 120 m² temperado');
      expect(result.total_area_m2).toBe(120);
    });

    it('should extract "120 metros quadrados"', () => {
      const result = extractPricingInfo('box 120 metros quadrados');
      expect(result.total_area_m2).toBe(120);
    });

    it('should extract "120m" followed by a price (regression: "box 120m 550 o metro quadrado")', () => {
      const result = extractPricingInfo('box 120m 550 o metro quadrado');
      expect(result.total_area_m2).toBe(120);
      expect(result.unit_price_m2).toBe(550);
    });

    it('should NOT treat "L x A" dimensions as total area', () => {
      const result = extractPricingInfo('box 200 x 200 550 o metro quadrado');
      expect(result.total_area_m2).toBeNull();
      expect(result.unit_price_m2).toBe(550);
    });
  });
});
