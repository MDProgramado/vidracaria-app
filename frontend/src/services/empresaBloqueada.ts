/** Mensagem do desenho (seção 7.6) para quem usa uma empresa bloqueada. */
export const AVISO_EMPRESA_BLOQUEADA = 'Acesso suspenso. Fale com o suporte.';

/** Verdadeiro só para a resposta 403 que o backend dá quando a empresa está bloqueada. */
export function ehEmpresaBloqueada(error: unknown): boolean {
  const response = (error as { response?: { status?: number; data?: { code?: unknown } } } | undefined)
    ?.response;
  return response?.status === 403 && response.data?.code === 'EMPRESA_BLOQUEADA';
}
