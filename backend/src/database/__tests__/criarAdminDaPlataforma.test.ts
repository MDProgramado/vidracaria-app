import { spawnSync } from 'node:child_process';
import path from 'node:path';
import bcrypt from 'bcrypt';
import db from '../../config/database';
import { criarOuTrocarAdmin } from '../scripts/criarAdminDaPlataforma';

const EMAIL = `script-${Date.now()}@teste.local`;

describe('script que cria o admin da plataforma', () => {
  afterAll(async () => {
    await db('platform_admins').where({ email: EMAIL }).del();
  });

  it('cria o admin e devolve a senha uma vez', async () => {
    const { criado, senha } = await criarOuTrocarAdmin(EMAIL, 'Maicon', db);
    expect(criado).toBe(true);
    expect(senha).toHaveLength(16);
    const linha = await db('platform_admins').where({ email: EMAIL }).first();
    expect(linha.name).toBe('Maicon');
    expect(await bcrypt.compare(senha, linha.password_hash)).toBe(true);
  });

  it('rodar de novo troca a senha e não duplica', async () => {
    const antes = await db('platform_admins').where({ email: EMAIL }).first();
    const { criado, senha } = await criarOuTrocarAdmin(EMAIL, 'Maicon Douglas', db);
    expect(criado).toBe(false);
    const linhas = await db('platform_admins').where({ email: EMAIL });
    expect(linhas).toHaveLength(1);
    expect(linhas[0].name).toBe('Maicon Douglas');
    expect(linhas[0].id).toBe(antes.id);
    expect(await bcrypt.compare(senha, linhas[0].password_hash)).toBe(true);
    expect(linhas[0].password_hash).not.toBe(antes.password_hash);
  });

  it('e-mail é guardado em minúsculas', async () => {
    const { criado } = await criarOuTrocarAdmin(`  ${EMAIL.toUpperCase()} `, 'Maicon', db);
    expect(criado).toBe(false);
    expect(await db('platform_admins').where({ email: EMAIL }).count({ n: '*' })).toEqual([{ n: '1' }]);
  });
});


/**
 * O container `migrate` só tem NODE_ENV e DATABASE_URL (docker-compose.yml).
 * O script tem de rodar assim, sem JWT_SECRET e sem os outros do backend.
 */
describe('o script rodando como no container migrate', () => {
  const EMAIL_DO_CONTAINER = `script-container-${Date.now()}@teste.local`;

  afterAll(async () => {
    await db('platform_admins').where({ email: EMAIL_DO_CONTAINER }).del();
  });

  it('cria o admin só com NODE_ENV e DATABASE_URL', () => {
    const resultado = spawnSync(
      process.execPath,
      ['-r', 'ts-node/register/transpile-only', 'src/database/scripts/criarAdminDaPlataforma.ts', '--email', EMAIL_DO_CONTAINER, '--nome', 'Admin do container'],
      {
        cwd: path.resolve(__dirname, '../../..'),
        env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_ENV: 'production', DATABASE_URL: process.env.DATABASE_URL },
        encoding: 'utf-8',
        timeout: 60000,
      },
    );
    expect(resultado.stderr).not.toContain('Falha na validação');
    expect(resultado.status).toBe(0);
    expect(resultado.stdout).toContain('Admin da plataforma criado.');
  }, 70000);
});
