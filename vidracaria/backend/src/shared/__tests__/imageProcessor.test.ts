import { processUpload } from '../imageProcessor';
import fs from 'node:fs/promises';
import path from 'node:path';

describe('imageProcessor shared utility', () => {
  const UPLOADS_DIR = path.join(__dirname, '..', '..', '..', 'uploads');

  afterAll(async () => {
    // Clean up created upload directories if needed
    try {
      await fs.rm(UPLOADS_DIR, { recursive: true, force: true });
    } catch (_) {}
  });

  it('processes image buffer, creates raw, optimized, and thumbnail files', async () => {
    // Smallest 1x1 transparent PNG buffer
    const mockImageBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );

    const result = await processUpload(mockImageBuffer, 'test_sample.png');

    expect(result).toHaveProperty('originalUrl');
    expect(result).toHaveProperty('optimizedUrl');
    expect(result).toHaveProperty('thumbnailUrl');
    expect(result.originalUrl).toContain('/uploads/raw/');
    expect(result.optimizedUrl).toContain('/uploads/optimized/');
    expect(result.thumbnailUrl).toContain('/uploads/thumbs/');
  });

  it('throws error when buffer is invalid', async () => {
    const invalidBuffer = Buffer.from('not an image data string');
    await expect(processUpload(invalidBuffer, 'bad.jpg')).rejects.toThrow();
  });
});
