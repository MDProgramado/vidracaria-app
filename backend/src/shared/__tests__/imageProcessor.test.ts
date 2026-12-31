import { processUpload } from '../imageProcessor';
import fs from 'node:fs/promises';
import path from 'node:path';
import { itNaEmpresa } from '../../__tests__/helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../companies';

describe('imageProcessor shared utility', () => {
  const UPLOADS_DIR = path.join(__dirname, '..', '..', '..', 'uploads');

  afterAll(async () => {
    // Clean up created upload directories if needed
    try {
      await fs.rm(UPLOADS_DIR, { recursive: true, force: true });
    } catch (_) {}
  });

  itNaEmpresa('processes image buffer, creates raw, optimized, and thumbnail files', async () => {
    // Smallest 1x1 transparent PNG buffer
    const mockImageBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );

    const result = await processUpload(mockImageBuffer, 'test_sample.png');

    expect(result).toHaveProperty('originalUrl');
    expect(result).toHaveProperty('optimizedUrl');
    expect(result).toHaveProperty('thumbnailUrl');
    const base = `/api/arquivos/companies/${TEMPLATE_COMPANY_ID}/fotos`;
    expect(result.originalUrl.startsWith(`${base}/raw/`)).toBe(true);
    expect(result.optimizedUrl.startsWith(`${base}/optimized/`)).toBe(true);
    expect(result.thumbnailUrl.startsWith(`${base}/thumbs/`)).toBe(true);
  });

  itNaEmpresa('throws error when buffer is invalid', async () => {
    const invalidBuffer = Buffer.from('not an image data string');
    await expect(processUpload(invalidBuffer, 'bad.jpg')).rejects.toThrow();
  });
});
