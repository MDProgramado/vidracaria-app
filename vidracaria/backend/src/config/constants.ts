/**
 * Constantes globais do sistema.
 * Conforme SDD Seção 12.1 - Convenção UPPER_SNAKE para constantes.
 */

// Upload de arquivos
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB (Gov G.2 security)
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
export const MAX_PHOTOS_PER_INSTALL = 5;

// JWT
export const JWT_ACCESS_EXPIRATION = '15m'; // Gov G.2 security
export const JWT_REFRESH_EXPIRATION = '7d';

// Paginação
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// Rate Limiting (Gov G.2 security)
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutos
export const RATE_LIMIT_MAX_REQUESTS = 100;

// Bcrypt (Gov G.2 security)
export const BCRYPT_SALT_ROUNDS = 12;
