/** Classes repetidas nas telas do painel. */
export const CAMPO =
  'block w-full px-3 py-2.5 border border-neutral-300 rounded-lg text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm min-h-[44px]';
export const ROTULO = 'block text-sm font-medium text-neutral-700 mb-1.5';
export const BOTAO_PRINCIPAL =
  'inline-flex justify-center items-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 min-h-[44px]';
export const BOTAO_SECUNDARIO =
  'inline-flex justify-center items-center gap-2 py-2 px-3 rounded-lg text-sm font-medium text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-50 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50';
export const AVISO_DE_ERRO = 'bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm font-medium';

/** A mensagem do servidor, ou uma genérica. */
export function mensagemDoErro(err: unknown): string {
  const resposta = (err as { response?: { data?: { error?: string } } })?.response;
  return resposta?.data?.error ?? 'Erro ao conectar com o servidor.';
}
