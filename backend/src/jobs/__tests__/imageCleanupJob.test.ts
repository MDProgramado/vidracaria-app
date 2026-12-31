/**
 * Etapa 4: as fotos originais ficam em uploads/companies/<id>/fotos/raw.
 * A limpeza semanal apaga as de mais de 30 dias em todas as empresas.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { limparFotosOriginaisAntigas } from '../imageCleanupJob';
import { PASTA_DOS_ARQUIVOS } from '../../shared/storage';

describe('limpeza das fotos originais', () => {
  const empresa = crypto.randomUUID();
  const pastaRaw = path.join(PASTA_DOS_ARQUIVOS, 'companies', empresa, 'fotos', 'raw');
  const pastaOtimizada = path.join(PASTA_DOS_ARQUIVOS, 'companies', empresa, 'fotos', 'optimized');

  afterAll(() => {
    fs.rmSync(path.join(PASTA_DOS_ARQUIVOS, 'companies', empresa), { recursive: true, force: true });
  });

  it('apaga só as originais com mais de 30 dias, de qualquer empresa', async () => {
    fs.mkdirSync(pastaRaw, { recursive: true });
    fs.mkdirSync(pastaOtimizada, { recursive: true });
    const velha = path.join(pastaRaw, 'velha.png');
    const nova = path.join(pastaRaw, 'nova.png');
    const otimizadaVelha = path.join(pastaOtimizada, 'velha.webp');
    for (const f of [velha, nova, otimizadaVelha]) fs.writeFileSync(f, 'x');
    const quarentaDiasAtras = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    fs.utimesSync(velha, quarentaDiasAtras, quarentaDiasAtras);
    fs.utimesSync(otimizadaVelha, quarentaDiasAtras, quarentaDiasAtras);

    const apagadas = await limparFotosOriginaisAntigas();

    expect(apagadas).toBeGreaterThanOrEqual(1);
    expect(fs.existsSync(velha)).toBe(false);
    expect(fs.existsSync(nova)).toBe(true);
    expect(fs.existsSync(otimizadaVelha)).toBe(true);
  });
});
