import fs from 'fs';
import path from 'path';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { env } from '../config/env';

const uploadsDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

let s3Client: S3Client | null = null;
if (env.S3_ENDPOINT && env.S3_ACCESS_KEY && env.S3_SECRET_KEY) {
  s3Client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION || 'us-east-1',
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY
    },
    forcePathStyle: true
  });
}

export const storage = {
  async saveFile(file: { buffer: Buffer; originalname: string; mimetype: string }): Promise<string> {
    const ext = path.extname(file.originalname);
    const sanitizedBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${Date.now()}_${sanitizedBase}${ext}`;

    if (s3Client && env.S3_BUCKET) {
      const command = new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: `attachments/${filename}`,
        Body: file.buffer,
        ContentType: file.mimetype
      });
      await s3Client.send(command);
      return `${env.S3_ENDPOINT}/${env.S3_BUCKET}/attachments/${filename}`;
    } else {
      const filePath = path.join(uploadsDir, filename);
      await fs.promises.writeFile(filePath, file.buffer);
      return `/uploads/${filename}`;
    }
  },

  async deleteFile(fileUrl: string): Promise<void> {
    if (!fileUrl) return;

    if (s3Client && env.S3_BUCKET && fileUrl.includes(env.S3_BUCKET)) {
      const key = fileUrl.split(`${env.S3_BUCKET}/`)[1];
      if (key) {
        const command = new DeleteObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: key
        });
        await s3Client.send(command).catch(() => {});
      }
    } else if (fileUrl.startsWith('/uploads/')) {
      const filename = path.basename(fileUrl);
      const filePath = path.join(uploadsDir, filename);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath).catch(() => {});
      }
    }
  }
};
