import { api } from './api';

/** URL de arquivo do backend, que só abre com login (etapa 4). */
export function ehArquivoComLogin(url: string | null | undefined): url is string {
  return typeof url === 'string' && url.startsWith('/api/arquivos/');
}

/** Busca um arquivo do backend com o token (a base do axios já é /api). */
export async function buscarArquivo(url: string): Promise<Blob> {
  const res = await api.get(url.replace(/^\/api/, ''), { responseType: 'blob' });
  return res.data as Blob;
}

/**
 * Abre um arquivo do backend numa aba nova. Um link comum não leva o token,
 * por isso o arquivo é buscado antes. Se o navegador bloquear a aba, baixa.
 */
export async function abrirArquivo(url: string, nome?: string): Promise<void> {
  if (!ehArquivoComLogin(url)) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  const blobUrl = URL.createObjectURL(await buscarArquivo(url));
  // Sem "noopener" nos recursos: com ele o window.open devolve sempre null, e
  // não daria para saber se a aba abriu. O opener é cortado logo depois.
  const aba = window.open(blobUrl, '_blank');
  if (aba) {
    aba.opener = null;
  } else {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = nome || url.split('/').pop() || 'arquivo';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  // Dá tempo para a aba nova carregar antes de liberar a memória.
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
}
