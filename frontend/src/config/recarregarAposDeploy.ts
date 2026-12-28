const CHAVE = 'hefoclass:recarga-apos-deploy';
const INTERVALO_MINIMO_MS = 10_000;

interface Opcoes {
  alvo?: EventTarget;
  recarregar?: () => void;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  agora?: () => number;
}

/**
 * Depois de um deploy, uma aba aberta (ou o app instalado, com o service worker
 * antigo) pode pedir um arquivo .js que não existe mais. O Vite avisa com o
 * evento `vite:preloadError`; aqui a página recarrega para pegar a versão nova.
 * Se o erro voltar logo depois da recarga, não recarrega de novo (evita laço).
 */
export function instalarRecargaAposDeploy({
  alvo = window,
  recarregar = () => window.location.reload(),
  storage = window.sessionStorage,
  agora = Date.now,
}: Opcoes = {}) {
  alvo.addEventListener('vite:preloadError', (evento) => {
    const ultima = Number(storage.getItem(CHAVE) ?? 0);
    if (agora() - ultima < INTERVALO_MINIMO_MS) return;
    storage.setItem(CHAVE, String(agora()));
    evento.preventDefault();
    recarregar();
  });
}
