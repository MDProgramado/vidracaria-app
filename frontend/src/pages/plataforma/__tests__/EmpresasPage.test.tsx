import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EmpresasPage } from '../EmpresasPage';
import { useAuthStore } from '../../../stores/authStore';

const apiPlataforma = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../../services/apiPlataforma', () => ({ apiPlataforma }));

const ATIVA = {
  id: 'e1', nome: 'Vidraçaria Sol', cnpj: '12345678000190', status: 'ATIVA', motivoDoBloqueio: null,
  usuarios: 3, orcamentos: 12, ordensDeServico: 4, ultimoAcesso: '2026-12-30T14:05:00.000Z',
};
const BLOQUEADA = {
  id: 'e2', nome: 'Vidraçaria Lua', cnpj: null, status: 'BLOQUEADA', motivoDoBloqueio: 'Pagamento atrasado',
  usuarios: 1, orcamentos: 0, ordensDeServico: 0, ultimoAcesso: null,
};

function abrir() {
  return render(
    <MemoryRouter>
      <EmpresasPage />
    </MemoryRouter>,
  );
}

describe('EmpresasPage', () => {
  beforeEach(() => {
    apiPlataforma.get.mockReset();
    apiPlataforma.post.mockReset();
  });
  afterEach(cleanup);

  it('mostra as vidraçarias com os totais', async () => {
    apiPlataforma.get.mockResolvedValue({ data: [ATIVA, BLOQUEADA] });
    abrir();

    const sol = (await screen.findByText('Vidraçaria Sol')).closest('tr')!;
    const lua = screen.getByText('Vidraçaria Lua').closest('tr')!;
    expect(apiPlataforma.get).toHaveBeenCalledWith('/empresas');
    for (const coluna of ['Vidraçaria', 'CNPJ', 'Situação', 'Usuários', 'Orçamentos', 'OS', 'Último acesso']) {
      expect(screen.getByRole('columnheader', { name: coluna })).toBeInTheDocument();
    }
    expect(within(sol).getByText('Ativa')).toBeInTheDocument();
    expect(within(sol).getByText('12')).toBeInTheDocument();
    expect(within(sol).getByRole('button', { name: 'Bloquear' })).toBeInTheDocument();
    expect(within(lua).getByText('Bloqueada')).toBeInTheDocument();
    expect(within(lua).getByText('Pagamento atrasado')).toBeInTheDocument();
    expect(within(lua).getByText('Nunca')).toBeInTheDocument();
    expect(within(lua).getByRole('button', { name: 'Desbloquear' })).toBeInTheDocument();
  });

  it('cadastrar mostra a senha temporária uma vez', async () => {
    apiPlataforma.get.mockResolvedValue({ data: [] });
    apiPlataforma.post.mockResolvedValue({
      data: { empresa: { id: 'e3', nome: 'Vidraçaria Nova' }, admin: { email: 'dono@nova.com', senhaTemporaria: 'Tmp-abc123XYZ' } },
    });
    abrir();
    await screen.findByText('Nenhuma vidraçaria cadastrada ainda.');

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar vidraçaria' }));
    fireEvent.change(screen.getByLabelText('Nome da vidraçaria'), { target: { value: 'Vidraçaria Nova' } });
    fireEvent.change(screen.getByLabelText('Nome do dono'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('E-mail do dono'), { target: { value: 'dono@nova.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));

    expect(await screen.findByText('Vidraçaria cadastrada. Passe estes dados ao dono. A senha aparece só agora.')).toBeInTheDocument();
    expect(screen.getByText('Tmp-abc123XYZ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument();
    expect(apiPlataforma.post).toHaveBeenCalledWith('/empresas', {
      nome: 'Vidraçaria Nova',
      dono: { nome: 'Ana', email: 'dono@nova.com' },
    });

    // A senha some ao fechar: o Esc não fecha esta tela, e o "Fechar" pede confirmação.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByText('Tmp-abc123XYZ')).toBeInTheDocument();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(confirmar).toHaveBeenCalledWith('Já copiou a senha? Ela não aparece de novo.');
    expect(screen.getByText('Tmp-abc123XYZ')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await waitFor(() => expect(screen.queryByText('Tmp-abc123XYZ')).not.toBeInTheDocument());
    confirmar.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar vidraçaria' }));
    expect(screen.getByLabelText('Nome da vidraçaria')).toHaveValue('');
    expect(screen.queryByText('Tmp-abc123XYZ')).not.toBeInTheDocument();
  });

  it('bloquear pede motivo', async () => {
    apiPlataforma.get.mockResolvedValue({ data: [ATIVA] });
    apiPlataforma.post.mockResolvedValue({ data: { ...ATIVA, status: 'BLOQUEADA', motivoDoBloqueio: 'Pedido do dono' } });
    abrir();

    const linha = (await screen.findByText('Vidraçaria Sol')).closest('tr')!;
    fireEvent.click(within(linha).getByRole('button', { name: 'Bloquear' }));
    const modal = screen.getByRole('dialog');
    fireEvent.click(within(modal).getByRole('button', { name: 'Bloquear' }));
    expect(apiPlataforma.post).not.toHaveBeenCalled();

    fireEvent.change(within(modal).getByLabelText('Motivo'), { target: { value: 'Pedido do dono' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Bloquear' }));
    await waitFor(() => expect(apiPlataforma.post).toHaveBeenCalledWith('/empresas/e1/bloquear', { motivo: 'Pedido do dono' }));
  });

  it('lista vazia mostra o aviso', async () => {
    apiPlataforma.get.mockResolvedValue({ data: [] });
    abrir();
    expect(await screen.findByText('Nenhuma vidraçaria cadastrada ainda.')).toBeInTheDocument();
  });

  it('entrar para suporte guarda a sessão e abre o sistema', async () => {
    apiPlataforma.get.mockResolvedValue({ data: [ATIVA, BLOQUEADA] });
    apiPlataforma.post.mockResolvedValue({
      data: {
        accessToken: 'token-de-suporte',
        user: { id: 'u9', name: 'Suporte da plataforma', email: 'suporte-e1@plataforma.invalid', role: 'ADMIN', companyId: 'e1', suporte: true },
        expiraEm: '2026-12-31T18:00:00.000Z',
      },
    });
    const abrirAba = vi.spyOn(window, 'open').mockReturnValue(null);
    abrir();

    const sol = (await screen.findByText('Vidraçaria Sol')).closest('tr')!;
    const lua = screen.getByText('Vidraçaria Lua').closest('tr')!;
    expect(within(lua).queryByRole('button', { name: 'Entrar para suporte' })).not.toBeInTheDocument();
    fireEvent.click(within(sol).getByRole('button', { name: 'Entrar para suporte' }));

    await waitFor(() => expect(abrirAba).toHaveBeenCalledWith('/', '_blank'));
    expect(apiPlataforma.post).toHaveBeenCalledWith('/empresas/e1/suporte');
    const sessao = useAuthStore.getState();
    expect(sessao.accessToken).toBe('token-de-suporte');
    expect(sessao.user?.suporte).toBe(true);
    expect(sessao.user?.expiraEm).toBe('2026-12-31T18:00:00.000Z');
    abrirAba.mockRestore();
    useAuthStore.setState({ user: null, accessToken: null, isAuthenticated: false });
  });
});
