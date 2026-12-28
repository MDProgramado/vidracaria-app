import { describe, expect, it, vi } from 'vitest';
import { instalarRecargaAposDeploy } from '../recarregarAposDeploy';

function ambiente(inicio = 1_000_000) {
  const alvo = new EventTarget();
  const reload = vi.fn();
  const guardado = new Map<string, string>();
  const storage = {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
  };
  let agora = inicio;
  instalarRecargaAposDeploy({ alvo, recarregar: reload, storage, agora: () => agora });
  const arquivoSumiu = () => {
    const ev = new Event('vite:preloadError', { cancelable: true });
    alvo.dispatchEvent(ev);
    return ev;
  };
  return { reload, arquivoSumiu, passar: (ms: number) => void (agora += ms) };
}

describe('instalarRecargaAposDeploy', () => {
  it('recarrega a página quando um arquivo do site antigo não existe mais', () => {
    const { reload, arquivoSumiu } = ambiente();
    const ev = arquivoSumiu();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(true);
  });

  it('não entra em laço se o erro volta logo depois de recarregar', () => {
    const { reload, arquivoSumiu, passar } = ambiente();
    arquivoSumiu();
    passar(2_000);
    arquivoSumiu();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('recarrega de novo num deploy seguinte, bem depois', () => {
    const { reload, arquivoSumiu, passar } = ambiente();
    arquivoSumiu();
    passar(60_000);
    arquivoSumiu();
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
