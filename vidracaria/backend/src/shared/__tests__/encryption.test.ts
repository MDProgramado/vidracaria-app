import { encrypt, decrypt, isEncrypted } from '../encryption';

describe('Shared Encryption Module (AES-256-GCM)', () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  afterAll(() => {
    process.env.ENCRYPTION_KEY = originalKey;
  });

  it('should encrypt and decrypt a plaintext string correctly', () => {
    const original = '123.456.789-00';
    const ciphertext = encrypt(original);

    expect(ciphertext).not.toBe(original);
    expect(isEncrypted(ciphertext)).toBe(true);

    const decrypted = decrypt(ciphertext);
    expect(decrypted).toBe(original);
  });

  it('should encrypt CNPJ strings correctly', () => {
    const cnpj = '12.345.678/0001-99';
    const encrypted = encrypt(cnpj);

    expect(isEncrypted(encrypted)).toBe(true);
    expect(decrypt(encrypted)).toBe(cnpj);
  });

  it('should handle null, undefined, or empty string gracefully', () => {
    expect(encrypt('')).toBe('');
    expect(decrypt('')).toBe('');
    expect(isEncrypted('')).toBe(false);
    expect(isEncrypted(null as any)).toBe(false);
  });

  it('should not re-encrypt an already encrypted string', () => {
    const original = '456.789.123-99';
    const encryptedOnce = encrypt(original);
    const encryptedTwice = encrypt(encryptedOnce);

    expect(encryptedTwice).toBe(encryptedOnce);
    expect(decrypt(encryptedTwice)).toBe(original);
  });

  it('should return original text if decrypting a non-encrypted legacy string', () => {
    const legacyCpf = '111.222.333-44';
    expect(isEncrypted(legacyCpf)).toBe(false);
    expect(decrypt(legacyCpf)).toBe(legacyCpf);
  });

  it('should throw error if ENCRYPTION_KEY is missing or invalid length', () => {
    delete process.env.ENCRYPTION_KEY;
    expect(() => encrypt('test')).toThrow('ENCRYPTION_KEY não está configurada');

    process.env.ENCRYPTION_KEY = 'short-key';
    expect(() => encrypt('test')).toThrow('ENCRYPTION_KEY inválida');
  });

  it('should throw error if decryption fails due to corrupted auth tag', () => {
    const encrypted = encrypt('123.456.789-00');
    const parts = encrypted.split(':');
    const corruptedTag = parts[1].substring(0, 30) + '00';
    const corrupted = `${parts[0]}:${corruptedTag}:${parts[2]}`;

    expect(() => decrypt(corrupted)).toThrow('Falha ao descriptografar');
  });
});
