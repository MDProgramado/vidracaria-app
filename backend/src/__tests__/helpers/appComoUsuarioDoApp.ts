/**
 * Carrega módulos do app numa cópia isolada (jest.isolateModules), com o `db`
 * conectado como o usuário do app (vidracaria_app). Assim a trava do banco vale
 * nos testes: com o superusuário da suíte comum, ela não vale.
 */
import type { Knex } from 'knex';
import { conexaoComoUsuarioDoApp, urlDoUsuarioDoApp } from './usuarioDoApp';

interface Fechavel {
  quit?: () => Promise<unknown>;
  close?: () => Promise<unknown>;
}

export async function carregarComoUsuarioDoApp<T>(
  carregar: () => T,
  antes?: () => void,
): Promise<{ modulo: T; fechar: () => Promise<void> }> {
  // Garante o usuário e as permissões no banco de teste.
  await (await conexaoComoUsuarioDoApp()).destroy();

  const urlOriginal = process.env.TEST_DATABASE_URL;
  process.env.TEST_DATABASE_URL = urlDoUsuarioDoApp();
  let modulo!: T;
  let dbIsolado!: Knex;
  let cacheIsolado: Record<string, Fechavel | undefined> | undefined;
  let filaIsolada: Fechavel | undefined;
  try {
    jest.isolateModules(() => {
      antes?.();
      modulo = carregar();
      /* eslint-disable @typescript-eslint/no-require-imports */
      dbIsolado = require('../../config/database').default;
      cacheIsolado = require('../../shared/cache').cache;
      filaIsolada = require('../../config/queue').pdfQueue;
      /* eslint-enable @typescript-eslint/no-require-imports */
    });
  } finally {
    process.env.TEST_DATABASE_URL = urlOriginal;
  }

  // Sem isto, um teste com a trava passaria sem provar nada.
  const { rows } = await dbIsolado.raw('select current_user as usuario');
  if (rows[0].usuario !== 'vidracaria_app') {
    await dbIsolado.destroy();
    throw new Error(`A cópia isolada conectou como ${rows[0].usuario}, não como vidracaria_app`);
  }

  // Fecha o mesmo que o src/__tests__/setup.ts fecha, só que na cópia isolada.
  async function fechar(): Promise<void> {
    await dbIsolado.destroy();
    const clientes = [cacheIsolado?.redisClient, cacheIsolado?.redisPub, cacheIsolado?.redisSub];
    await Promise.all(clientes.map((c) => c?.quit?.().catch(() => undefined)));
    await filaIsolada?.close?.().catch(() => undefined);
  }

  return { modulo, fechar };
}
