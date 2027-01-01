import { afterEach, describe, expect, it, vi } from 'vitest';
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

const navegacao = vi.hoisted(() => ({ irPara: vi.fn() }));
vi.mock('../navegacao', () => navegacao);

import { api } from '../api';
import { useAuthStore } from '../../stores/authStore';

function responder401(config: InternalAxiosRequestConfig): Promise<never> {
  return Promise.reject(
    new AxiosError('401', 'ERR_BAD_REQUEST', config, null, {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config,
      data: { error: 'O acesso de suporte terminou.' },
    }),
  );
}

describe('a sessão de suporte no api', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    navegacao.irPara.mockReset();
    useAuthStore.setState({ user: null, accessToken: null, isAuthenticated: false });
  });

  it('no suporte, o 401 não renova e volta para o painel', async () => {
    const post = vi.spyOn(axios, 'post');
    useAuthStore.setState({
      user: { id: 'u9', name: 'Suporte da plataforma', email: 's@plataforma.invalid', role: 'ADMIN', suporte: true },
      accessToken: 'token-de-suporte',
      isAuthenticated: true,
    });
    await expect(api.get('/clients', { adapter: responder401 })).rejects.toBeInstanceOf(AxiosError);
    expect(post).not.toHaveBeenCalled();
    expect(navegacao.irPara).toHaveBeenCalledWith('/plataforma');
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();
  });

  it('fora do suporte, o 401 ainda tenta renovar', async () => {
    const post = vi.spyOn(axios, 'post').mockRejectedValue(new Error('sem cookie'));
    useAuthStore.setState({
      user: { id: 'u1', name: 'Ana', email: 'ana@teste.local', role: 'ADMIN' },
      accessToken: 'token-normal',
      isAuthenticated: true,
    });
    await expect(api.get('/clients', { adapter: responder401 })).rejects.toBeTruthy();
    expect(post).toHaveBeenCalledWith('/api/auth/refresh', {}, { withCredentials: true });
    expect(navegacao.irPara).not.toHaveBeenCalledWith('/plataforma');
  });

  it('"Sair do Sistema" no suporte encerra o acesso, sem apagar o cookie de outra sessão', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ status: 204 });
    useAuthStore.setState({
      user: { id: 'u9', name: 'Suporte da plataforma', email: 's@plataforma.invalid', role: 'ADMIN', suporte: true },
      accessToken: 'token-de-suporte',
      isAuthenticated: true,
    });
    useAuthStore.getState().logout();
    await vi.waitFor(() => expect(navegacao.irPara).toHaveBeenCalledWith('/plataforma'));
    const urls = post.mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.endsWith('/suporte/sair'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/auth/logout'))).toBe(false);
    const sair = post.mock.calls.find((c) => String(c[0]).endsWith('/suporte/sair'))!;
    expect(sair[2]).toEqual(expect.objectContaining({ headers: { Authorization: 'Bearer token-de-suporte' } }));
    expect(useAuthStore.getState().user).toBeNull();
  });
});
