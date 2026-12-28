import { describe, expect, it } from 'vitest';
import { ehEmpresaBloqueada } from '../empresaBloqueada';

describe('ehEmpresaBloqueada', () => {
  it('reconhece o 403 de empresa bloqueada', () => {
    expect(
      ehEmpresaBloqueada({ response: { status: 403, data: { code: 'EMPRESA_BLOQUEADA' } } }),
    ).toBe(true);
  });

  it('não confunde com outro 403', () => {
    expect(
      ehEmpresaBloqueada({
        response: { status: 403, data: { error: 'Acesso negado: privilégios insuficientes' } },
      }),
    ).toBe(false);
  });

  it('não confunde com 401', () => {
    expect(
      ehEmpresaBloqueada({ response: { status: 401, data: { code: 'EMPRESA_BLOQUEADA' } } }),
    ).toBe(false);
  });

  it('erro sem resposta', () => {
    expect(ehEmpresaBloqueada(new Error('Network Error'))).toBe(false);
    expect(ehEmpresaBloqueada(undefined)).toBe(false);
  });
});
