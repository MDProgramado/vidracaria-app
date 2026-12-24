/**
 * Esconde a senha de uma URL de banco antes de ir para o log.
 * postgres://user:senha@host/db -> postgres://user:***@host/db
 */
export function maskDatabaseUrl(url: string | undefined): string {
  if (!url) return '(não definida)';
  return url.replace(/^([a-z][a-z0-9+.-]*:\/\/[^:/@]+):.*@/i, '$1:***@');
}
