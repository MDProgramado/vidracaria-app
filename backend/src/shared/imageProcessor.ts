import sharp from 'sharp';
import path from 'node:path';
import { logger } from './logger';
import { storage } from './storage';

export interface ProcessedImage {
  originalUrl: string; // The raw original URL (for backup)
  optimizedUrl: string; // Reduced max 1200px WebP
  thumbnailUrl: string; // 300px WebP
}

/**
 * Processa a imagem em memória e grava as três versões na pasta da empresa do
 * contexto (`companies/<id>/fotos/...`), devolvendo as URLs `/api/arquivos/...`.
 */
export async function processUpload(buffer: Buffer, originalName: string): Promise<ProcessedImage> {
  const fileExt = path.extname(originalName).toLowerCase();
  const image = sharp(buffer);

  try {
    // Pipeline para a imagem otimizada: MAX 1200px, WebP (quality 85%), remove EXIF
    const otimizada = await image
      .clone()
      .resize(1200, null, { withoutEnlargement: true }) // null height = keep aspect ratio
      .webp({ quality: 85 })
      .toBuffer();

    // Pipeline para o thumbnail: 300px, WebP (quality 80%)
    const miniatura = await image
      .clone()
      .resize(300, null, { withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const originalUrl = await storage.saveFile(
      { buffer, originalname: `original${fileExt}`, mimetype: 'application/octet-stream' },
      'fotos/raw',
    );
    const optimizedUrl = await storage.saveFile(
      { buffer: otimizada, originalname: 'otimizada.webp', mimetype: 'image/webp' },
      'fotos/optimized',
    );
    const thumbnailUrl = await storage.saveFile(
      { buffer: miniatura, originalname: 'miniatura.webp', mimetype: 'image/webp' },
      'fotos/thumbs',
    );
    return { originalUrl, optimizedUrl, thumbnailUrl };
  } catch (err: any) {
    logger.error(`[ImageProcessor] Falha ao processar imagem ${originalName}: ${err.message}`);
    throw err;
  }
}
