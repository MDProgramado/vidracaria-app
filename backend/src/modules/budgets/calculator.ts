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

  /**
   * Arredonda uma medida em CM para cima, no múltiplo configurado (em CM).
   * REG-002: "medidas lineares arredondadas para o múltiplo de 0,5 cm".
   * Antes a medida era convertida para metros antes do arredondamento, e o
   * múltiplo 0,5 virava 0,5 m (50 cm), inflando a área do orçamento.
   */
  private roundCmUp(value_cm: number): number {
    const multiple = Number(this.config.ARREDONDAMENTO_CM);
    if (!(multiple > 0)) return value_cm;
    const steps = new Decimal(value_cm).div(multiple).toDecimalPlaces(9).ceil();
    return steps.mul(multiple).toNumber();
  }

  /** Lados arredondados (REG-002), em metros. */
  public roundedSidesM(width_cm: number, height_cm: number): { width: number; height: number } {
    return {
      width: new Decimal(this.roundCmUp(width_cm)).div(100).toNumber(),
      height: new Decimal(this.roundCmUp(height_cm)).div(100).toNumber(),
    };
  }

  public calculateM2(width_cm: number, height_cm: number): number {
    const { width: w_m, height: h_m } = this.roundedSidesM(width_cm, height_cm);

    // Produto em Decimal: evita que ruído de ponto flutuante (ex.: 1.4300000000000002)
    // some um centavo de m² no arredondamento para cima.
    let m2 = new Decimal(w_m).mul(h_m).toNumber();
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

    const scaled = new Decimal(m2).mul(factor).toDecimalPlaces(9);
    if (this.config.ARREDONDAMENTO_M2_TIPO === 'ceil') {
      m2 = scaled.ceil().div(factor).toNumber();
    } else {
      // round is allowed if the user knows what they are doing, but ceil is standard
      m2 = scaled.round().div(factor).toNumber();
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
