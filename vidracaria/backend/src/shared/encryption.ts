import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 12 bytes / 96 bits recomendado para AES-GCM

function getEncryptionKey(): Buffer {
  const hexKey = process.env.ENCRYPTION_KEY;
  if (!hexKey) {
    throw new Error('ENCRYPTION_KEY não está configurada no ambiente (requer 64 caracteres hexadecimais / 32 bytes).');
  }
  if (hexKey.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error('ENCRYPTION_KEY inválida. Deve conter exatamente 64 caracteres hexadecimais (32 bytes).');
  }
  return Buffer.from(hexKey, 'hex');
}

/**
 * Verifica se um valor string já está no formato de dados criptografados (iv:authTag:encryptedData em hex)
 */
export function isEncrypted(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return false;
  const parts = value.split(':');
  if (parts.length !== 3) return false;
  const [ivHex, tagHex, dataHex] = parts;
  const isHex = (str: string) => /^[0-9a-fA-F]+$/.test(str);
  return (
    ivHex.length === 24 &&
    tagHex.length === 32 &&
    dataHex.length > 0 &&
    isHex(ivHex) &&
    isHex(tagHex) &&
    isHex(dataHex)
  );
}

/**
 * Criptografa uma string usando AES-256-GCM (autenticado)
 * Retorna no formato `iv:authTag:encryptedData` em hex
 */
export function encrypt(plaintext: string | null | undefined): string {
  if (!plaintext) return '';
  if (isEncrypted(plaintext)) return plaintext; // Evita re-criptografia se já estiver criptografado

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Descriptografa uma string em formato `iv:authTag:encryptedData` em hex
 * Se a string não estiver no formato criptografado, retorna o próprio valor original.
 */
export function decrypt(ciphertext: string | null | undefined): string {
  if (!ciphertext) return '';
  if (!isEncrypted(ciphertext)) return ciphertext; // Tolerância para valores legados em texto claro

  try {
    const key = getEncryptionKey();
    const [ivHex, tagHex, encryptedHex] = ciphertext.split(':');

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(tagHex, 'hex');
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    throw new Error(`Falha ao descriptografar dado sensível: ${(error as Error).message}`);
  }
}
