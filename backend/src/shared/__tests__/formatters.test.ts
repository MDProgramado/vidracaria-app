import {
  formatCurrency,
  formatDate,
  formatBudgetNumber,
  translateBudgetStatus,
  translateStatus,
  BUDGET_STATUS_LABELS
} from '../formatters';

describe('formatters shared utility', () => {
  describe('formatCurrency', () => {
    it('formats positive numbers as BRL currency', () => {
      const res = formatCurrency(1234.56);
      expect(res).toContain('1.234,56');
    });

    it('formats string numbers', () => {
      const res = formatCurrency('1500');
      expect(res).toContain('1.500,00');
    });

    it('handles null, undefined, 0, or empty string', () => {
      expect(formatCurrency(null)).toContain('0,00');
      expect(formatCurrency(undefined)).toContain('0,00');
      expect(formatCurrency('')).toContain('0,00');
      expect(formatCurrency(0)).toContain('0,00');
    });

    it('handles invalid NaN strings', () => {
      expect(formatCurrency('not-a-number')).toBe('R$ 0,00');
    });
  });

  describe('formatDate', () => {
    it('formats valid Date object or ISO string', () => {
      const dateStr = '2026-08-06T12:00:00.000Z';
      const formatted = formatDate(dateStr);
      expect(formatted).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    });

    it('returns current date string when input is null or undefined', () => {
      const res1 = formatDate(null);
      const res2 = formatDate(undefined);
      expect(res1).toMatch(/\d{2}\/\d{2}\/\d{4}/);
      expect(res2).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    });

    it('returns current date when input is invalid date string', () => {
      const res = formatDate('invalid-date-string');
      expect(res).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    });
  });

  describe('formatBudgetNumber', () => {
    it('formats numeric values with leading zeroes', () => {
      expect(formatBudgetNumber(5)).toBe('#0005');
      expect(formatBudgetNumber('42')).toBe('#0042');
      expect(formatBudgetNumber(12345)).toBe('#12345');
    });

    it('returns string already starting with #', () => {
      expect(formatBudgetNumber('#0099')).toBe('#0099');
    });

    it('uses idFallback when number is empty or non-numeric', () => {
      expect(formatBudgetNumber(null, 'abc12345-6789')).toBe('#abc12345');
      expect(formatBudgetNumber(undefined, '98765432-1000')).toBe('#98765432');
    });

    it('returns #0000 when no valid number or idFallback is provided', () => {
      expect(formatBudgetNumber(null)).toBe('#0000');
      expect(formatBudgetNumber(undefined)).toBe('#0000');
      expect(formatBudgetNumber('')).toBe('#0000');
    });
  });

  describe('translateBudgetStatus', () => {
    it('translates known status codes', () => {
      expect(translateBudgetStatus('EM_ELABORACAO')).toBe('Em Elaboração');
      expect(translateBudgetStatus('APROVADO_OS_GERADA')).toBe('Aprovado (OS Gerada)');
      expect(translateBudgetStatus('RECUSADO')).toBe('Recusado');
    });

    it('returns "Em Elaboração" for null or undefined status', () => {
      expect(translateBudgetStatus(null)).toBe('Em Elaboração');
      expect(translateBudgetStatus(undefined)).toBe('Em Elaboração');
    });

    it('returns original status string if not present in mapping', () => {
      expect(translateBudgetStatus('CUSTOM_STATUS')).toBe('CUSTOM_STATUS');
    });
  });

  describe('translateStatus alias', () => {
    it('works identically to translateBudgetStatus', () => {
      expect(translateStatus('EM_ELABORACAO')).toBe('Em Elaboração');
      expect(translateStatus('APROVADO_OS_GERADA')).toBe('Aprovado (OS Gerada)');
      expect(translateStatus('PAGO')).toBe('Pago');
      expect(translateStatus('FINALIZADO')).toBe('Finalizado');
    });
  });
});
