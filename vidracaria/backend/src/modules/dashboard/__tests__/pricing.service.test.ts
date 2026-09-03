import db from '../../../config/database';
import { pricingService } from '../pricing.service';

describe('Pricing Service', () => {
  it('should fetch pricing insights without errors', async () => {
    const res = await pricingService.getPricingInsights('all');
    expect(res).toHaveProperty('summary');
    expect(res).toHaveProperty('items');
    expect(Array.isArray(res.items)).toBe(true);
  });

  it('should handle checkPricingAlerts without throwing', async () => {
    await expect(pricingService.checkPricingAlerts()).resolves.not.toThrow();
  });
});
