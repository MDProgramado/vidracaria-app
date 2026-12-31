import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { TrocarSenhaPage } from '../TrocarSenhaPage';
import { useAuthStore } from '../../../stores/authStore';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../../services/api', () => ({ api, performRefresh: vi.fn() }));

function abrir() {
  return render(
    <MemoryRouter initialEntries={['/trocar-senha']}>
      <Routes>
        <Route path="/trocar-senha" element={<TrocarSenhaPage />} />
        <Route path="/" element={<p>Tela inicial</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function preencher(atual: string, nova: string, repetida: string) {
  fireEvent.change(screen.getByLabelText('Senha atual'), { target: { value: atual } });
  fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: nova } });
  fireEvent.change(screen.getByLabelText('Repita a nova senha'), { target: { value: repetida } });
  fireEvent.click(screen.getByRole('button', { name: 'Trocar senha' }));
}

describe('TrocarSenhaPage', () => {
  beforeEach(() => {
    api.post.mockReset();
    useAuthStore.setState({
      user: { id: 'u1', name: 'Dono', email: 'dono@x.com', role: 'ADMIN', precisaTrocarSenha: true },
      accessToken: 'token-velho',
      isAuthenticated: true,
      isInitializing: false,
    });
  });
  afterEach(cleanup);

  it('envia a senha atual e a nova', async () => {
    api.post.mockResolvedValue({
      data: {
        accessToken: 'token-novo',
        user: { id: 'u1', name: 'Dono', email: 'dono@x.com', role: 'ADMIN', precisaTrocarSenha: false },
      },
    });
    abrir();
    preencher('temporaria1', 'minha-senha-nova', 'minha-senha-nova');

    expect(await screen.findByText('Tela inicial')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/auth/trocar-senha', {
      senhaAtual: 'temporaria1',
      senhaNova: 'minha-senha-nova',
    });
    expect(useAuthStore.getState().accessToken).toBe('token-novo');
    expect(useAuthStore.getState().user?.precisaTrocarSenha).toBe(false);
  });

  it('senhas diferentes não enviam', async () => {
    abrir();
    preencher('temporaria1', 'minha-senha-nova', 'outra-senha-nova');

    expect(await screen.findByText('As senhas não são iguais')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('erro do servidor aparece na tela', async () => {
    api.post.mockRejectedValue({ response: { status: 400, data: { error: 'Senha atual incorreta' } } });
    abrir();
    preencher('errada123', 'minha-senha-nova', 'minha-senha-nova');

    expect(await screen.findByText('Senha atual incorreta')).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBe('token-velho');
  });
});
