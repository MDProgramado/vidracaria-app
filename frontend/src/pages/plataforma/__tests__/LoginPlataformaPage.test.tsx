import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPlataformaPage } from '../LoginPlataformaPage';
import { usePlataformaStore } from '../../../stores/plataformaStore';

const apiPlataforma = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../../services/apiPlataforma', () => ({ apiPlataforma }));

function abrir() {
  return render(
    <MemoryRouter initialEntries={['/plataforma/login']}>
      <Routes>
        <Route path="/plataforma/login" element={<LoginPlataformaPage />} />
        <Route path="/plataforma" element={<p>Lista do painel</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LoginPlataformaPage', () => {
  beforeEach(() => {
    apiPlataforma.post.mockReset();
    usePlataformaStore.getState().sair();
  });
  afterEach(cleanup);

  it('login guarda o token e vai para o painel', async () => {
    const admin = { id: 'a1', name: 'Maicon', email: 'admin@plataforma.com' };
    apiPlataforma.post.mockResolvedValue({ data: { token: 'token-da-plataforma', admin } });
    abrir();

    expect(screen.getByRole('heading', { name: 'Painel da plataforma' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'admin@plataforma.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha-do-teste' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Lista do painel')).toBeInTheDocument();
    expect(apiPlataforma.post).toHaveBeenCalledWith('/login', { email: 'admin@plataforma.com', password: 'senha-do-teste' });
    expect(usePlataformaStore.getState()).toMatchObject({ token: 'token-da-plataforma', admin });
    expect(sessionStorage.getItem('plataforma')).toContain('token-da-plataforma');
  });

  it('erro do login aparece na tela', async () => {
    apiPlataforma.post.mockRejectedValue({ response: { status: 401, data: { error: 'E-mail ou senha inválidos' } } });
    abrir();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'admin@plataforma.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'errada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('E-mail ou senha inválidos')).toBeInTheDocument();
    expect(usePlataformaStore.getState().token).toBeNull();
  });
});
