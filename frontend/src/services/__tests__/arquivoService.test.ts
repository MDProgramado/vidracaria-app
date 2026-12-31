import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirArquivo } from '../arquivoService';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../api', () => ({ api }));

describe('abrirArquivo', () => {
  const cliques = vi.fn();
  let abaFalsa: { opener: unknown };

  beforeEach(() => {
    api.get.mockResolvedValue({ data: new Blob(['x'], { type: 'application/pdf' }) });
    URL.createObjectURL = vi.fn(() => 'blob:arquivo') as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
    abaFalsa = { opener: window };
    // Como o navegador: com "noopener", o window.open devolve sempre null.
    vi.spyOn(window, 'open').mockImplementation(((_u?: string | URL, _t?: string, recursos?: string) =>
      recursos?.includes('noopener') ? null : abaFalsa) as typeof window.open);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(cliques);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    cliques.mockReset();
  });

  it('abre a aba e não baixa o arquivo junto', async () => {
    await abrirArquivo('/api/arquivos/companies/x/anexos/a.pdf');
    expect(window.open).toHaveBeenCalledWith('blob:arquivo', '_blank');
    expect(cliques).not.toHaveBeenCalled();
    expect(abaFalsa.opener).toBeNull();
  });

  it('com a aba bloqueada, baixa', async () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    await abrirArquivo('/api/arquivos/companies/x/anexos/a.pdf');
    expect(cliques).toHaveBeenCalledTimes(1);
  });
});
