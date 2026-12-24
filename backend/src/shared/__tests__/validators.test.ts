import {
  isValidCPF,
  isValidCNPJ,
  isValidCPFOrCNPJ,
  isValidEmail,
  isValidPhone,
  isValidCEP,
  sanitizeCPF,
  sanitizePhone,
} from '../validators';

describe('Shared Validators Module', () => {
  describe('CPF Validation', () => {
    it('validates correct CPFs', () => {
      expect(isValidCPF('52998224725')).toBe(true);
      expect(isValidCPF('11144477735')).toBe(true);
    });

    it('rejects invalid CPFs', () => {
      expect(isValidCPF('111.111.111-11')).toBe(false);
      expect(isValidCPF('12345678900')).toBe(false);
      expect(isValidCPF('123')).toBe(false);
    });
  });

  describe('CNPJ Validation', () => {
    it('validates correct CNPJs', () => {
      expect(isValidCNPJ('11.444.777/0001-61')).toBe(true);
      expect(isValidCNPJ('11444777000161')).toBe(true);
    });

    it('rejects invalid CNPJs', () => {
      expect(isValidCNPJ('00.000.000/0000-00')).toBe(false);
      expect(isValidCNPJ('11444777000199')).toBe(false);
      expect(isValidCNPJ('1234')).toBe(false);
    });
  });

  describe('CPF or CNPJ Combined Validation', () => {
    it('accepts valid CPF or CNPJ', () => {
      expect(isValidCPFOrCNPJ('52998224725')).toBe(true);
      expect(isValidCPFOrCNPJ('11444777000161')).toBe(true);
      expect(isValidCPFOrCNPJ('')).toBe(true); // Optional
    });

    it('rejects invalid strings', () => {
      expect(isValidCPFOrCNPJ('12345')).toBe(false);
    });
  });

  describe('Phone Validation and Sanitization', () => {
    it('sanitizes phone number to digits only', () => {
      expect(sanitizePhone('(11) 98765-4321')).toBe('11987654321');
    });

    it('validates 10 or 11 digit phones', () => {
      expect(isValidPhone('11987654321')).toBe(true); // 11 digits
      expect(isValidPhone('1133334444')).toBe(true);  // 10 digits
      expect(isValidPhone('123')).toBe(false);
      expect(isValidPhone('119876543210')).toBe(false);
    });
  });

  describe('Email Validation', () => {
    it('validates correct emails', () => {
      expect(isValidEmail('usuario@dominio.com.br')).toBe(true);
      expect(isValidEmail('test.name+tag@example.com')).toBe(true);
    });

    it('rejects invalid emails', () => {
      expect(isValidEmail('email-sem-arroba')).toBe(false);
      expect(isValidEmail('user@domain')).toBe(false);
    });
  });

  describe('CEP Validation', () => {
    it('validates 8 digit CEPs', () => {
      expect(isValidCEP('01001-000')).toBe(true);
      expect(isValidCEP('01001000')).toBe(true);
      expect(isValidCEP('123')).toBe(false);
    });
  });
});
