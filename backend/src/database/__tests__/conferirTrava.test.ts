/**
 * Etapa 3b: a conferência da trava (scripts/sql/conferir-trava.sql), a mesma
 * que roda na cópia do banco de produção antes da migração de verdade.
 */
import fs from 'node:fs';
import path from 'node:path';
import db from '../../config/database';
import { TABELAS_COM_TRAVA } from '../migrations/20261230_trava_por_empresa';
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
    expect(final!.rows).toHaveLength(TABELAS_COM_TRAVA.length);
    const falhas = final!.rows.filter((r) => r.ok !== true);
    expect(falhas).toEqual([]);
  });

  it('a conferência termina sem deixar nada', async () => {
    const { rows } = await db.raw(
      `select to_regclass('conferencia_trava') as tabela, current_user as usuario, 1 as um`,
    );
    expect(rows[0]).toEqual({ tabela: null, usuario: 'test', um: 1 });
  });
});
