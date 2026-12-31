/**
 * Etapa 4: o backup do banco e a saúde detalhada saem da área das empresas
 * (seções 7.5 e 9 do desenho). Até o painel da plataforma (etapa 5), essas
 * rotas respondem 404 para qualquer usuário de empresa.
 */
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import app from '../../../app';
import { BackupService } from '../backup.service';

const ADMIN = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

describe('backup e saúde só para a plataforma (etapa 4)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('ADMIN de empresa não dispara backup', async () => {
    const backup = jest.spyOn(BackupService, 'runBackup').mockResolvedValue({} as Awaited<ReturnType<typeof BackupService.runBackup>>);
    const res = await request(app).post('/api/maintenance/backup').set(ADMIN);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Não encontrado' });
    expect(backup).not.toHaveBeenCalled();
  });

  it('ADMIN de empresa não vê o status do backup', async () => {
    const res = await request(app).get('/api/maintenance/backup/status').set(ADMIN);
    expect(res.status).toBe(404);
  });

  it('ADMIN de empresa não vê a saúde detalhada', async () => {
    for (const rota of ['/health/detailed', '/health/metrics']) {
      const res = await request(app).get(rota).set(ADMIN);
      expect([rota, res.status]).toEqual([rota, 404]);
    }
  });

  it('a saúde simples continua aberta', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });

  it('sem login continua 401', async () => {
    const res = await request(app).post('/api/maintenance/backup');
    expect(res.status).toBe(401);
    const saude = await request(app).get('/health/detailed');
    expect(saude.status).toBe(401);
  });

  it('o db-backup apaga dumps antigos', () => {
    const compose = fs.readFileSync(path.join(__dirname, '../../../../../docker-compose.yml'), 'utf8');
    const inicio = compose.indexOf('  db-backup:');
    expect(inicio).toBeGreaterThan(-1);
    const fim = compose.indexOf('\n  ', compose.indexOf('profiles:', inicio));
    const servico = compose.slice(inicio, fim);
    const paraNoErro = servico.indexOf('set -e');
    const dump = servico.indexOf('pg_dump');
    const renomeia = servico.indexOf('mv /backups/em_andamento.tmp /backups/vidracaria_');
    const limpeza = servico.indexOf("find /backups -name 'vidracaria_*.dump' -mtime +14 -delete");
    // Um pg_dump que falha para o script antes da limpeza, e o dump pela
    // metade não tem o nome que a limpeza conta como backup.
    expect(paraNoErro).toBeGreaterThan(-1);
    expect(dump).toBeGreaterThan(paraNoErro);
    expect(renomeia).toBeGreaterThan(dump);
    expect(limpeza).toBeGreaterThan(renomeia);
  });
});
