process.env.NODE_ENV = 'test';
process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';


// Silenciar logs durante testes (evita poluição no output do Jest)
// Winston já respeita NODE_ENV=test se configurado, mas garantimos aqui:
import { logger } from '../shared/logger';
logger.silent = true;

import db from '../config/database';

beforeAll(() => {
  // Configurações globais de teste
});

afterAll(async () => {
  // 1. Fechar conexão com o banco (evita "open handle" do knex)
  await db.destroy();

  // 2. Fechar clientes Redis do cache (se inicializados)
  try {
    const { cache } = await import('../shared/cache');
    const cacheAny = cache as any;
    const clients = [cacheAny.redisClient, cacheAny.redisPub, cacheAny.redisSub];
    await Promise.all(
      clients
        .filter((c: any) => c && typeof c.quit === 'function')
        .map((c: any) => c.quit().catch(() => {}))
    );
  } catch (_) {}

  // 3. Fechar fila Bull (se inicializada com Redis)
  try {
    const { pdfQueue } = await import('../config/queue');
    if (pdfQueue) {
      await pdfQueue.close();
    }
  } catch (_) {}
});
