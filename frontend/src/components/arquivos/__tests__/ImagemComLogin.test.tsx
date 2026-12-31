import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { ImagemComLogin } from '../ImagemComLogin';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../../services/api', () => ({ api }));

describe('ImagemComLogin', () => {
  let contador = 0;
  const criar = vi.fn(() => `blob:imagem-${++contador}`);
  const liberar = vi.fn();

  beforeEach(() => {
    contador = 0;
    api.get.mockReset();
    criar.mockClear();
    liberar.mockClear();
    URL.createObjectURL = criar as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = liberar as unknown as typeof URL.revokeObjectURL;
  });
  afterEach(cleanup);

  it('busca o arquivo com login e mostra como blob', async () => {
    api.get.mockResolvedValue({ data: new Blob(['x'], { type: 'image/png' }) });
    render(<ImagemComLogin src="/api/arquivos/companies/x/imagens/a.png" alt="Foto do ambiente" />);
    await waitFor(() => expect(screen.getByRole('img', { name: 'Foto do ambiente' })).toHaveAttribute('src', 'blob:imagem-1'));
    expect(api.get).toHaveBeenCalledWith('/arquivos/companies/x/imagens/a.png', { responseType: 'blob' });
  });

  it('URL de fora passa direto', () => {
    render(<ImagemComLogin src="blob:abc" alt="Prévia" />);
    expect(screen.getByRole('img', { name: 'Prévia' })).toHaveAttribute('src', 'blob:abc');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('libera o blob ao trocar e ao sair', async () => {
    api.get.mockResolvedValue({ data: new Blob(['x']) });
    const { rerender, unmount } = render(<ImagemComLogin src="/api/arquivos/companies/x/imagens/a.png" alt="Foto" />);
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:imagem-1'));
    rerender(<ImagemComLogin src="/api/arquivos/companies/x/imagens/b.png" alt="Foto" />);
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:imagem-2'));
    expect(liberar).toHaveBeenCalledWith('blob:imagem-1');
    unmount();
    expect(liberar).toHaveBeenCalledWith('blob:imagem-2');
  });

  it('busca que falha mostra o texto', async () => {
    api.get.mockRejectedValue(new Error('404'));
    render(<ImagemComLogin src="/api/arquivos/companies/x/imagens/sumiu.png" alt="Foto que sumiu" />);
    await waitFor(() => expect(screen.getByText('Foto que sumiu')).toBeInTheDocument());
    expect(screen.queryByRole('img')).toBeNull();
  });
});
