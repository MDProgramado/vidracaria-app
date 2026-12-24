import { MARKET_PRICES, getPriceProfileFactor, getGlassReferencePrice } from '../marketPrices';

describe('Market Prices', () => {
  describe('getPriceProfileFactor', () => {
    it('should return 0.85 for economico profile (any case)', () => {
      expect(getPriceProfileFactor('ECONOMICO')).toBe(0.85);
      expect(getPriceProfileFactor('economico')).toBe(0.85);
    });

    it('should return 1.0 for padrao profile (any case)', () => {
      expect(getPriceProfileFactor('PADRAO')).toBe(1.0);
      expect(getPriceProfileFactor('padrao')).toBe(1.0);
    });

    it('should return 1.2 for premium profile (any case)', () => {
      expect(getPriceProfileFactor('PREMIUM')).toBe(1.2);
      expect(getPriceProfileFactor('premium')).toBe(1.2);
    });

    it('should default to 1.0 for unknown profiles', () => {
      expect(getPriceProfileFactor('DESCONHECIDO')).toBe(1.0);
      expect(getPriceProfileFactor('')).toBe(1.0);
    });
  });

  describe('MARKET_PRICES structure', () => {
    it('should expose the three price categories', () => {
      expect(MARKET_PRICES).toBeDefined();
      expect(MARKET_PRICES.vidros).toBeDefined();
      expect(MARKET_PRICES.acessorios).toBeDefined();
      expect(MARKET_PRICES.mao_de_obra).toBeDefined();
    });

    it('should have realistic glass price references with media field', () => {
      const comum4 = MARKET_PRICES.vidros['comum_4mm'];
      expect(comum4).toBeDefined();
      expect(comum4.min).toBeLessThanOrEqual(comum4.media);
      expect(comum4.media).toBeLessThanOrEqual(comum4.max);

      const temperado8 = MARKET_PRICES.vidros['temperado_8mm'];
      expect(temperado8.media).toBeGreaterThan(comum4.media);
    });

    it('should have accessory price references', () => {
      const kitBox = MARKET_PRICES.acessorios['kit_box_2_folhas'];
      expect(kitBox).toBeDefined();
      expect(kitBox.media).toBeGreaterThan(0);
    });

    it('should have labor price references', () => {
      const boxInstall = MARKET_PRICES.mao_de_obra['instalacao_box_m2'];
      expect(boxInstall).toBeDefined();
      expect(boxInstall.media).toBeGreaterThan(0);
    });
  });

  describe('getGlassReferencePrice', () => {
    it('should return null when no glass info is provided', () => {
      expect(getGlassReferencePrice(null, null)).toBeNull();
    });

    it('should return base price for valid glass', () => {
      const ref = getGlassReferencePrice('temperado', 8);
      expect(ref).not.toBeNull();
      expect(ref!.media).toBe(MARKET_PRICES.vidros['temperado_8mm'].media);
    });

    it('should apply premium profile factor', () => {
      const ref = getGlassReferencePrice('temperado', 8, 'PREMIUM');
      expect(ref).not.toBeNull();
      expect(ref!.media).toBeCloseTo(MARKET_PRICES.vidros['temperado_8mm'].media * 1.2, 2);
    });
  });
});