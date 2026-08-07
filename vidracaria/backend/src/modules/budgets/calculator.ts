import Decimal from 'decimal.js';
import { logger } from '../../shared/logger';
import { env } from '../../config/env';

export interface BudgetConfig {
  ARREDONDAMENTO_CM: number;
  ARREDONDAMENTO_M2_CASAS: number;
  ARREDONDAMENTO_M2_TIPO: 'ceil' | 'round' | 'floor';
}

export const defaultConfig: BudgetConfig = {
  ARREDONDAMENTO_CM: 0.5,
  ARREDONDAMENTO_M2_CASAS: 2,
  ARREDONDAMENTO_M2_TIPO: 'ceil'
};

export class Calculator {
  private config: BudgetConfig;

  constructor(config: Partial<BudgetConfig> = {}) {
    this.config = { ...defaultConfig, ...config };
  }

  private roundToMultiple(value: number, multiple: number): number {
    return Math.ceil(value / multiple) * multiple;
  }

  public calculateM2(width_cm: number, height_cm: number): number {
    const w_m = this.roundToMultiple(width_cm / 100, this.config.ARREDONDAMENTO_CM);
    const h_m = this.roundToMultiple(height_cm / 100, this.config.ARREDONDAMENTO_CM);
    
    let m2 = w_m * h_m;
    const factor = Math.pow(10, this.config.ARREDONDAMENTO_M2_CASAS);
    
    if (this.config.ARREDONDAMENTO_M2_TIPO === 'floor') {
      // ANTI-003: arredondamento para baixo bloqueado. Em dev logamos como warn, em prod/test como debug.
      if (env.NODE_ENV === 'development') {
        logger.warn("[ANTI-003] Tentativa de arredondamento para baixo bloqueada. Forçando CEIL.");
      } else {
        logger.debug("[ANTI-003] Arredondamento FLOOR bloqueado; forçando CEIL.");
      }
      this.config.ARREDONDAMENTO_M2_TIPO = 'ceil';
    }

    if (this.config.ARREDONDAMENTO_M2_TIPO === 'ceil') {
      m2 = Math.ceil(m2 * factor) / factor;
    } else {
      // round is allowed if the user knows what they are doing, but ceil is standard
      m2 = Math.round(m2 * factor) / factor;
    }

    return m2;
  }

  public calculateLinearMeter(width_cm: number, height_cm: number): number {
    const w_m = width_cm / 100;
    const h_m = height_cm / 100;
    return (w_m + h_m) * 2;
  }

  public applyDiscount(subtotal: number, type: 'PERCENT' | 'FIXED' | null, value: number | null): number {
    if (!type || !value) return subtotal;
    
    const sub = new Decimal(subtotal);
    const val = new Decimal(value);
    
    if (type === 'PERCENT') {
      const discount = sub.mul(val).div(100);
      return sub.sub(discount).toNumber();
    } else {
      return sub.sub(val).toNumber();
    }
  }

  public calculateMargin(cost: number, sell: number): number {
    if (sell === 0) return 0;
    const c = new Decimal(cost);
    const s = new Decimal(sell);
    return s.sub(c).div(s).mul(100).toNumber();
  }
}
