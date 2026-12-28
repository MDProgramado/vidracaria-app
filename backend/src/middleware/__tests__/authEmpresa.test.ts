/**
 * Etapa 2a: o token leva a empresa, o middleware guarda a empresa no contexto
 * e barra empresa bloqueada (seções 7.5 e 7.6 do desenho). Banco e JWT reais.
 */
import jwt from 'jsonwebtoken';
import db from '../../config/database';
import { asyncContext } from '../../shared/asyncContext';
import { currentCompanyId } from '../../shared/companyContext';
import { EmpresaBloqueadaError } from '../../shared/errors';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';
import { authenticate } from '../auth';
import { errorHandler } from '../errorHandler';

type Res = { statusCode?: number; body?: unknown; status: (c: number) => Res; json: (b: unknown) => Res };

function fakeRes(): Res {
  const res: Res = {
    status(c) { res.statusCode = c; return res; },
    json(b) { res.body = b; return res; },
  };
  return res;
}

const BLOQUEIO = { error: 'Acesso suspenso. Fale com o suporte.', code: 'EMPRESA_BLOQUEADA' };

let empresaB: string;

function tokenDe(payload: Record<string, unknown>): string {
  return jwt.sign(payload, process.env.JWT_SECRET as string, { expiresIn: '5m' });
}

/** Roda o middleware dentro de um contexto de requisição e anota o que o next viu. */
async function rodar(token: string) {
  const req: any = { headers: { authorization: `Bearer ${token}` } };
  const res = fakeRes();
  const visto: { chamado: number; companyId?: string } = { chamado: 0 };
  await asyncContext.run({ requestId: 'r1' }, async () => {
    await authenticate(req, res as any, () => {
      visto.chamado += 1;
      visto.companyId = currentCompanyId();
    });
  });
  return { req, res, visto };
}


describe('authenticate — empresa no token', () => {
  beforeAll(async () => {
    const [b] = await db('companies').insert({ name: 'Empresa B do teste de login' }).returning('id');
    empresaB = b.id;
  });

  afterAll(async () => {
    await db('companies').where({ id: empresaB }).del();
  });

  it('token com empresa ativa: segue e põe a empresa no contexto', async () => {
    const { req, res, visto } = await rodar(tokenDe({ userId: 'u1', role: 'ADMIN', companyId: empresaB }));
    expect(res.statusCode).toBeUndefined();
    expect(visto).toEqual({ chamado: 1, companyId: empresaB });
    expect(req.user.companyId).toBe(empresaB);
  });

  it('token sem companyId: 401', async () => {
    const { res, visto } = await rodar(tokenDe({ userId: 'u1', role: 'ADMIN' }));
    expect(res.statusCode).toBe(401);
    expect(visto.chamado).toBe(0);
  });

  it('empresa bloqueada: 403 com a mensagem do desenho', async () => {
    await db('companies').where({ id: empresaB }).update({ status: 'BLOQUEADA', blocked_reason: 'Teste' });
    try {
      const { res, visto } = await rodar(tokenDe({ userId: 'u1', role: 'ADMIN', companyId: empresaB }));
      expect(res.statusCode).toBe(403);
      expect(res.body).toEqual(BLOQUEIO);
      expect(visto.chamado).toBe(0);
    } finally {
      await db('companies').where({ id: empresaB }).update({ status: 'ATIVA', blocked_reason: null });
    }
  });

  it('empresa apagada (deleted_at): 403 igual', async () => {
    await db('companies').where({ id: empresaB }).update({ deleted_at: db.fn.now() });
    try {
      const { res, visto } = await rodar(tokenDe({ userId: 'u1', role: 'ADMIN', companyId: empresaB }));
      expect(res.statusCode).toBe(403);
      expect(res.body).toEqual(BLOQUEIO);
      expect(visto.chamado).toBe(0);
    } finally {
      await db('companies').where({ id: empresaB }).update({ deleted_at: null });
    }
  });

  it('token de teste vale para a empresa modelo', async () => {
    const { visto } = await rodar('DUMMY_TOKEN_FOR_TESTS');
    expect(visto).toEqual({ chamado: 1, companyId: TEMPLATE_COMPANY_ID });
  });

  it('currentCompanyId fora de requisição falha com mensagem clara', () => {
    expect(() => currentCompanyId()).toThrow('Requisição sem empresa no contexto');
  });

  it('errorHandler responde AppError com o status e o código dela', () => {
    const res = fakeRes();
    errorHandler(new EmpresaBloqueadaError(), {} as any, res as any, jest.fn());
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual(BLOQUEIO);
  });
});
