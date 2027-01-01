import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { FaixaDeSuporte } from '../FaixaDeSuporte';
import { useAuthStore } from '../../../stores/authStore';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('../../../services/api', () => ({ api, performRefresh: vi.fn() }));

// 15:00 no fuso do computador que roda o teste.
const EXPIRA = new Date(2026, 11, 31, 15, 0).toISOString();
const SUPORTE = { id: 'u9', name: 'Suporte da plataforma', email: 's@plataforma.invalid', role: 'ADMIN', suporte: true, expiraEm: EXPIRA };

function abrir() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<FaixaDeSuporte />} />
        <Route path="/plataforma" element={<p>Painel da plataforma</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('FaixaDeSuporte', () => {
  beforeEach(() => {
    api.post.mockReset();
  });
  afterEach(() => {
    cleanup();
    useAuthStore.setState({ user: null, accessToken: null, isAuthenticated: false });
  });

  it('mostra a faixa só na sessão de suporte', () => {
    useAuthStore.setState({ user: SUPORTE, accessToken: 't', isAuthenticated: true });
    const { unmount } = abrir();
    expect(screen.getByText('Suporte da plataforma acessando')).toBeInTheDocument();
    expect(screen.getByText('até 15:00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sair do suporte' })).toBeInTheDocument();
    unmount();

    useAuthStore.setState({ user: { ...SUPORTE, suporte: undefined, expiraEm: undefined }, accessToken: 't', isAuthenticated: true });
    abrir();
    expect(screen.queryByText('Suporte da plataforma acessando')).not.toBeInTheDocument();
  });

  it('sair do suporte encerra e volta para o painel', async () => {
    api.post.mockResolvedValue({ status: 204 });
    useAuthStore.setState({ user: SUPORTE, accessToken: 't', isAuthenticated: true });
    abrir();
    fireEvent.click(screen.getByRole('button', { name: 'Sair do suporte' }));
    expect(await screen.findByText('Painel da plataforma')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/suporte/sair');
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('sair do suporte volta para o painel mesmo se a chamada falhar', async () => {
    api.post.mockRejectedValue(new Error('rede'));
    useAuthStore.setState({ user: SUPORTE, accessToken: 't', isAuthenticated: true });
    abrir();
    fireEvent.click(screen.getByRole('button', { name: 'Sair do suporte' }));
    expect(await screen.findByText('Painel da plataforma')).toBeInTheDocument();
    expect(useAuthStore.getState().user).toBeNull();
  });
});
