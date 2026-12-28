/**
 * O token fixo DUMMY_TOKEN_FOR_TESTS só pode valer no ambiente de teste.
 * Antes ele dava acesso de ADMIN em qualquer ambiente, inclusive produção.
 */
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';

type Res = { statusCode?: number; body?: unknown; status: (c: number) => Res; json: (b: unknown) => Res };

function fakeRes(): Res {
  const res: Res = {
    status(c) { res.statusCode = c; return res; },
    json(b) { res.body = b; return res; },
  };
  return res;
}

function loadAuth(nodeEnv: string) {
  jest.resetModules();
  jest.doMock('../../config/env', () => ({ env: { NODE_ENV: nodeEnv, JWT_SECRET: 'unit-test-secret' } }));
  // A conferência de empresa ativa usa o banco; aqui só importa o token.
  jest.doMock('../../shared/companyStatus', () => ({ companyIsActive: jest.fn().mockResolvedValue(true) }));
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../auth') as typeof import('../auth');
}

describe('authenticate — token de teste', () => {
  afterEach(() => {
    jest.dontMock('../../config/env');
    jest.dontMock('../../shared/companyStatus');
  });

  it.each(['production', 'development', 'staging'])('recusa o token de teste em %s', async (nodeEnv) => {
    const { authenticate } = loadAuth(nodeEnv);
    const req: any = { headers: { authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' } };
    const res = fakeRes();
    const next = jest.fn();

    await authenticate(req, res as any, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
    expect(req.user).toBeUndefined();
  });

  it('aceita o token de teste só quando NODE_ENV=test', async () => {
    const { authenticate } = loadAuth('test');
    const req: any = { headers: { authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' } };
    const next = jest.fn();

    await authenticate(req, fakeRes() as any, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ userId: 'test-user-id', role: 'ADMIN', companyId: TEMPLATE_COMPANY_ID });
  });
});
