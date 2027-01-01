import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { AcessosDoSuporte } from '../AcessosDoSuporte';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../../../services/api', () => ({ api }));

const ENCERRADO = {
  id: 'a1',
  inicio: new Date(2026, 11, 30, 14, 5).toISOString(),
  fim: new Date(2026, 11, 30, 14, 40).toISOString(),
  emAndamento: false,
};
const ABERTO = { id: 'a2', inicio: new Date(2026, 11, 31, 9, 0).toISOString(), fim: null, emAndamento: true };

describe('AcessosDoSuporte', () => {
  beforeEach(() => {
    api.get.mockReset();
  });
  afterEach(cleanup);

  it('lista os acessos dos últimos 30 dias', async () => {
    api.get.mockResolvedValue({ data: [ABERTO, ENCERRADO] });
    render(<AcessosDoSuporte />);
    expect(await screen.findByText('Acessos do suporte da plataforma nos últimos 30 dias')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/suporte/acessos');
    expect(screen.getByText('30/12/2026 14:05 até 14:40')).toBeInTheDocument();
    expect(screen.getByText('31/12/2026 09:00, em andamento')).toBeInTheDocument();
  });

  it('sem acessos, não mostra nada', async () => {
    api.get.mockResolvedValue({ data: [] });
    const { container } = render(<AcessosDoSuporte />);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('se a busca falhar, não mostra nada', async () => {
    api.get.mockImplementation(() => Promise.reject(new Error('rede')));
    const { container } = render(<AcessosDoSuporte />);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
