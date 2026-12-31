/**
 * O backup do banco é só o serviço `db-backup` do compose, com o superusuário
 * (etapa 4: limpeza de 14 dias; etapa 5: o backup do app saiu, porque com a
 * trava ligada ele falhava ou gravava um backup vazio).
 */
import fs from 'node:fs';
import path from 'node:path';

const compose = fs.readFileSync(path.join(__dirname, '../../../docker-compose.yml'), 'utf8').replace(/\r\n/g, '\n');

function servico(nome: string): string {
  const inicio = compose.indexOf(`\n  ${nome}:`);
  expect(inicio).toBeGreaterThan(-1);
  const fim = compose.slice(inicio + 1).search(/\n {2}[a-z][\w-]*:\n|\n[a-z]/);
  return fim === -1 ? compose.slice(inicio) : compose.slice(inicio, inicio + 1 + fim);
}

describe('backup do banco', () => {
  it('o db-backup apaga dumps antigos', () => {
    const backup = servico('db-backup');
    const paraNoErro = backup.indexOf('set -e');
    const dump = backup.indexOf('pg_dump');
    const renomeia = backup.indexOf('mv /backups/em_andamento.tmp /backups/vidracaria_');
    const limpeza = backup.indexOf("find /backups -name 'vidracaria_*.dump' -mtime +14 -delete");
    // Um pg_dump que falha para o script antes da limpeza, e o dump pela
    // metade não tem o nome que a limpeza conta como backup.
    expect(paraNoErro).toBeGreaterThan(-1);
    expect(dump).toBeGreaterThan(paraNoErro);
    expect(renomeia).toBeGreaterThan(dump);
    expect(limpeza).toBeGreaterThan(renomeia);
  });

  it('o backend não tem mais pasta de backup', () => {
    expect(servico('backend')).not.toMatch(/backups/);
    expect(compose).not.toMatch(/app_backups/);
  });
});
