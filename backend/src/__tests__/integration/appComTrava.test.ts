/**
 * Etapa 3b: o app inteiro conectado como o usuário do app (vidracaria_app),
 * com a trava do banco ligada (seções 7.5, 9 e 11 do desenho).
 * - toda rota GET sem parâmetro responde sem erro;
 * - A e B ao mesmo tempo nunca veem os dados uma da outra;
 * - uma chamada lenta à IA não prende conexão do pool.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import type { Express } from 'express';
import db from '../../config/database';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../helpers/appComoUsuarioDoApp';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const SRC = path.resolve(__dirname, '../..');
const ESPERA_DA_IA_MS = 1500;

/** As rotas GET sem parâmetro, lidas dos arquivos de rotas montados em app.ts. */
function rotasGetSemParametro(): string[] {
  const appTs = fs.readFileSync(path.join(SRC, 'app.ts'), 'utf8');
  const arquivoDoImport = new Map<string, string>();
  for (const [, nome, arquivo] of appTs.matchAll(/^import (\w+) from '\.\/(modules\/[^']+\.routes)';/gm)) {
    arquivoDoImport.set(nome, arquivo);
  }
  const rotas = new Set<string>();
  for (const [, prefixo, nome] of appTs.matchAll(/app\.use\('([^']+)',\s*(\w+)\)/g)) {
    const arquivo = arquivoDoImport.get(nome);
    if (!arquivo) continue;
    const fonte = fs.readFileSync(path.join(SRC, `${arquivo}.ts`), 'utf8');
    for (const [, caminho] of fonte.matchAll(/router\.get\(\s*['"]([^'"]+)['"]/g)) {
      if (caminho.includes(':')) continue;
      rotas.add(`${prefixo}${caminho === '/' ? '' : caminho}`);
    }
  }
  return [...rotas].sort();
}

/* eslint-disable @typescript-eslint/no-require-imports */
function lerTextoDevagar() {
  jest.doMock('../../modules/budgets/parser', () => {
    const real = jest.requireActual('../../modules/budgets/parser');
    return {
      ...real,
      parseBudgetText: async (texto: string) => {
        await new Promise((r) => setTimeout(r, ESPERA_DA_IA_MS));
        return real.parseBudgetText(texto);
      },
    };
  });
}
/* eslint-enable @typescript-eslint/no-require-imports */

describe('o app com a trava ligada (etapa 3b)', () => {
  let app: Express;
  let fechar: () => Promise<void>;
  let A: Empresa;
  let B: Empresa;
  let clienteDeA: string;
  let tokenDaModelo: string;
  let usuarioDaModelo: string;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A do app com trava');
    B = await criarEmpresaDeTeste('Empresa B do app com trava');
    [{ id: clienteDeA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente só de A', phone: '71955563001' })
      .returning('id');
    await db('clients').insert({ company_id: B.companyId, name: 'Cliente só de B', phone: '71955563002' });

    // A empresa modelo é a de produção hoje: a varredura das rotas usa um ADMIN dela.
    [{ id: usuarioDaModelo }] = await db('users')
      .insert({
        company_id: TEMPLATE_COMPANY_ID,
        name: 'Admin da varredura',
        email: `varredura-${crypto.randomUUID()}@teste.local`,
        password_hash: 'sem-login-por-senha',
        role: 'ADMIN',
      })
      .returning('id');
    tokenDaModelo = jwt.sign(
      { userId: usuarioDaModelo, role: 'ADMIN', teamMemberId: null, companyId: TEMPLATE_COMPANY_ID },
      process.env.JWT_SECRET as string,
      { expiresIn: '15m' },
    );

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const carregado = await carregarComoUsuarioDoApp(() => require('../../app').default as Express, lerTextoDevagar);
    app = carregado.modulo;
    fechar = carregado.fechar;
  });

  afterAll(async () => {
    await fechar?.();
    await db('users').where({ id: usuarioDaModelo }).del();
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('toda rota GET sem parâmetro responde sem erro com a trava', async () => {
    const rotas = rotasGetSemParametro();
    expect(rotas.length).toBeGreaterThan(20);
    const falhas: Array<{ rota: string; status: number; corpo: unknown }> = [];
    for (const rota of rotas) {
      const res = await request(app).get(rota).set('Authorization', `Bearer ${tokenDaModelo}`);
      if (res.status >= 500) falhas.push({ rota, status: res.status, corpo: res.body });
    }
    expect(falhas).toEqual([]);
  });

  it('A e B ao mesmo tempo nunca veem os dados uma da outra', async () => {
    const pedidos = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? A : B));
    const respostas = await Promise.all(
      pedidos.map((e) => request(app).get('/api/clients').set('Authorization', `Bearer ${e.token}`)),
    );
    respostas.forEach((res, i) => {
      const corpo = JSON.stringify(res.body);
      const minha = pedidos[i] === A ? 'Cliente só de A' : 'Cliente só de B';
      const outra = pedidos[i] === A ? 'Cliente só de B' : 'Cliente só de A';
      expect({ i, status: res.status, minha: corpo.includes(minha), outra: corpo.includes(outra) }).toEqual({
        i,
        status: 200,
        minha: true,
        outra: false,
      });
    });
  });

  it('chamada lenta à IA não prende conexão', async () => {
    const lentas = Array.from({ length: 12 }, () =>
      request(app)
        .post('/api/budgets/parse')
        .set('Authorization', `Bearer ${A.token}`)
        .send({ client_id: clienteDeA, text: 'janela de correr 120x100 vidro temperado 8mm' })
        .then((res) => res),
    );
    await new Promise((r) => setTimeout(r, 200));
    const inicio = Date.now();
    const lista = await request(app).get('/api/clients').set('Authorization', `Bearer ${B.token}`);
    const tempo = Date.now() - inicio;
    expect(lista.status).toBe(200);
    expect(tempo).toBeLessThan(1000);

    const resultados = await Promise.all(lentas);
    expect(resultados.map((r) => r.status).filter((s) => s >= 500)).toEqual([]);
  }, 30_000);

  it('gravar pelo app grava na empresa certa', async () => {
    const res = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${B.token}`)
      .send({ name: 'Gravado por B com trava', phone: '71955563003', type: 'PF', privacy_accepted: true });
    expect({ status: res.status, erro: res.body?.error }).toEqual({ status: 201, erro: undefined });
    const linha = await db('clients').where({ name: 'Gravado por B com trava' }).first();
    expect(linha.company_id).toBe(B.companyId);
  });
});
