import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { logger } from './logger';

export interface ProcessedImage {
  originalUrl: string; // The raw original URL (for backup)
  optimizedUrl: string; // Reduced max 1200px WebP
  thumbnailUrl: string; // 300px WebP
}

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

async function ensureDirs() {
  await fs.mkdir(path.join(UPLOADS_DIR, 'raw'), { recursive: true });
  await fs.mkdir(path.join(UPLOADS_DIR, 'optimized'), { recursive: true });
  await fs.mkdir(path.join(UPLOADS_DIR, 'thumbs'), { recursive: true });
}

/**
 * Processa a imagem em memória de forma assíncrona,
 * salvando no disco e retornando os caminhos gerados.
 */
export async function processUpload(buffer: Buffer, originalName: string): Promise<ProcessedImage> {
  await ensureDirs();

  const fileExt = path.extname(originalName).toLowerCase();
  const baseName = crypto.randomUUID();
  
  const rawFileName = `${baseName}_raw${fileExt}`;
  const optimizedFileName = `${baseName}_opt.webp`;
  const thumbFileName = `${baseName}_thumb.webp`;

  const rawPath = path.join(UPLOADS_DIR, 'raw', rawFileName);
  const optPath = path.join(UPLOADS_DIR, 'optimized', optimizedFileName);
  const thumbPath = path.join(UPLOADS_DIR, 'thumbs', thumbFileName);

  // 1. Salva o raw backup (em background, mas esperamos resolver para evitar problemas caso dê erro no FS)
  await fs.writeFile(rawPath, buffer);

  // 2. Cria instância do sharp
  const image = sharp(buffer);

  try {
    // Pipeline para a imagem otimizada: MAX 1200px, WebP (quality 85%), remove EXIF
    await image
      .clone()
      .resize(1200, null, { withoutEnlargement: true }) // null height = keep aspect ratio
      .webp({ quality: 85 })
      .toFile(optPath);

    // Pipeline para o thumbnail: 300px, WebP (quality 80%)
    await image
      .clone()
      .resize(300, null, { withoutEnlargement: true })
      .webp({ quality: 80 })
      .toFile(thumbPath);

    return {
      originalUrl: `/uploads/raw/${rawFileName}`,
      optimizedUrl: `/uploads/optimized/${optimizedFileName}`,
      thumbnailUrl: `/uploads/thumbs/${thumbFileName}`,
    };
  } catch (err: any) {
    logger.error(`[ImageProcessor] Falha ao processar imagem ${originalName}: ${err.message}`);
    throw err;
  }
}
