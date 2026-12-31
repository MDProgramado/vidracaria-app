import cron from 'node-cron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { logger } from '../shared/logger';
import { PASTA_DOS_ARQUIVOS } from '../shared/storage';

const TRINTA_DIAS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Apaga as fotos originais ("raw") com mais de 30 dias. Desde a etapa 4 elas
 * ficam em uploads/companies/<id>/fotos/raw, uma pasta por empresa. Mexe só
 * no disco, então não precisa de empresa no contexto. Devolve quantas apagou.
 */
export async function limparFotosOriginaisAntigas(agora = Date.now()): Promise<number> {
  const pastaDasEmpresas = path.join(PASTA_DOS_ARQUIVOS, 'companies');
  let empresas: string[];
  try {
    empresas = await fs.readdir(pastaDasEmpresas);
  } catch (error: any) {
    if (error.code === 'ENOENT') return 0;
    throw error;
  }

  let apagadas = 0;
  for (const empresa of empresas) {
    const pastaRaw = path.join(pastaDasEmpresas, empresa, 'fotos', 'raw');
    let arquivos: string[];
    try {
      arquivos = await fs.readdir(pastaRaw);
    } catch {
      continue;
    }
    for (const arquivo of arquivos) {
      const caminho = path.join(pastaRaw, arquivo);
      const stats = await fs.stat(caminho);
      if (stats.isFile() && agora - stats.mtimeMs > TRINTA_DIAS_MS) {
        await fs.unlink(caminho);
        apagadas++;
      }
    }
  }
  return apagadas;
}

/** Roda a limpeza todo domingo às 02:00. */
export function startImageCleanupJob() {
  cron.schedule('0 2 * * 0', async () => {
    logger.info('[ImageCleanupJob] Iniciando limpeza semanal de imagens raw antigas...');
    try {
      const apagadas = await limparFotosOriginaisAntigas();
      logger.info(`[ImageCleanupJob] Concluído. ${apagadas} imagens raw deletadas.`);
    } catch (error: any) {
      logger.error(`[ImageCleanupJob] Erro durante a limpeza: ${error.message}`);
    }
  });
}
