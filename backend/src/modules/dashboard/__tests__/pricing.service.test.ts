import db from '../../../config/database';
import { pricingService } from '../pricing.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';

describe('Pricing Service', () => {
  itNaEmpresa('should fetch pricing insights without errors', async () => {
    const res = await pricingService.getPricingInsights('all');
    expect(res).toHaveProperty('summary');
    expect(res).toHaveProperty('items');
    expect(Array.isArray(res.items)).toBe(true);
  });

  itNaEmpresa('should handle checkPricingAlerts without throwing', async () => {
    await expect(pricingService.checkPricingAlerts()).resolves.not.toThrow();
  });
});
