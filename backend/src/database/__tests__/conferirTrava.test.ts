/**
 * Etapa 3b: a conferência da trava (scripts/sql/conferir-trava.sql), a mesma
 * que roda na cópia do banco de produção antes da migração de verdade.
 */
import fs from 'node:fs';
import path from 'node:path';
import db from '../../config/database';
import { TABELAS_COM_TRAVA } from '../migrations/20261230_trava_por_empresa';
import { TABELAS_COM_TRAVA_DO_SUPORTE } from '../migrations/20270102_suporte_da_plataforma';
import { conexaoComoUsuarioDoApp } from '../../__tests__/helpers/usuarioDoApp';

const ARQUIVO = path.resolve(__dirname, '../../../../scripts/sql/conferir-trava.sql');

type Resultado = { command: string; fields?: Array<{ name: string }>; rows: Array<Record<string, unknown>> };

describe('conferência da trava (etapa 3b)', () => {
  beforeAll(async () => {
    await (await conexaoComoUsuarioDoApp()).destroy();
  });

  it('a conferência da trava passa no banco de teste', async () => {
    const resultados = (await db.raw(fs.readFileSync(ARQUIVO, 'utf8'))) as unknown as Resultado[];
    const final = resultados.find((r) => r.command === 'SELECT' && r.fields?.some((f) => f.name === 'ok'));
    expect(final).toBeDefined();
    expect(final!.rows).toHaveLength(TABELAS_COM_TRAVA.length + TABELAS_COM_TRAVA_DO_SUPORTE.length);
    const falhas = final!.rows.filter((r) => r.ok !== true);
    expect(falhas).toEqual([]);
  });

  it('acusa uma tabela vazia sem a trava', async () => {
    // Uma tabela sem linhas dá 0 = 0 nas contagens; a conferência precisa olhar a trava em si.
    const vazia = await db.raw(
      `select 'install_signatures' as tabela, (select count(*) from install_signatures)::int as n`,
    );
    expect(vazia.rows[0].n).toBe(0);
    await db.raw('ALTER TABLE install_signatures DISABLE ROW LEVEL SECURITY');
    try {
      const resultados = (await db.raw(fs.readFileSync(ARQUIVO, 'utf8'))) as unknown as Resultado[];
      const final = resultados.find((r) => r.command === 'SELECT' && r.fields?.some((f) => f.name === 'ok'));
      const linha = final!.rows.find((r) => r.tabela === 'install_signatures');
      expect(linha).toMatchObject({ ok: false });
    } finally {
      await db.raw('ALTER TABLE install_signatures ENABLE ROW LEVEL SECURITY');
    }
  });

  it('a conferência termina sem deixar nada', async () => {
    const { rows } = await db.raw(
      `select to_regclass('conferencia_trava') as tabela, current_user as usuario, 1 as um`,
    );
    expect(rows[0]).toEqual({ tabela: null, usuario: 'test', um: 1 });
  });
});
