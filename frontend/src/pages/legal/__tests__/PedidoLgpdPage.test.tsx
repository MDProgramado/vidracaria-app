import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { PedidoLgpdPage } from '../PedidoLgpdPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('../../../services/api', () => ({ api }));

function abrir(caminho: string) {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[caminho]}>
        <Routes>
          <Route path="/privacidade/:companyId" element={<PedidoLgpdPage />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>,
  );
}

describe('PedidoLgpdPage', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });
  afterEach(cleanup);

  it('mostra o nome e envia o pedido para a empresa do link', async () => {
    api.get.mockResolvedValue({ data: { nome: 'Vidraçaria Teste' } });
    api.post.mockResolvedValue({ data: { ok: true } });
    abrir('/privacidade/abc');

    expect(await screen.findByRole('heading', { name: 'Pedir a exclusão dos meus dados — Vidraçaria Teste' })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/gdpr/empresas/abc');

    fireEvent.change(screen.getByLabelText('Seu nome'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Telefone'), { target: { value: '71999990000' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@exemplo.com.br' } });
    fireEvent.change(screen.getByLabelText('Mensagem (opcional)'), { target: { value: 'Quero apagar meus dados.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    expect(await screen.findByText('Pedido enviado. A vidraçaria vai entrar em contato.')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/gdpr/empresas/abc/pedidos', {
      nome: 'Ana',
      telefone: '71999990000',
      email: 'ana@exemplo.com.br',
      mensagem: 'Quero apagar meus dados.',
    });
  });

  it('sem telefone e sem e-mail não envia', async () => {
    api.get.mockResolvedValue({ data: { nome: 'Vidraçaria Teste' } });
    abrir('/privacidade/abc');
    await screen.findByRole('heading', { name: /Vidraçaria Teste/ });

    fireEvent.change(screen.getByLabelText('Seu nome'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));

    expect(await screen.findByText('Informe um telefone ou um e-mail para a vidraçaria falar com você.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('link errado mostra aviso', async () => {
    api.get.mockRejectedValue({ response: { status: 404, data: { error: 'Vidraçaria não encontrada' } } });
    abrir('/privacidade/abc');

    expect(await screen.findByText('Vidraçaria não encontrada')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Enviar pedido' })).not.toBeInTheDocument());
    expect(screen.queryByLabelText('Seu nome')).not.toBeInTheDocument();
  });
});
