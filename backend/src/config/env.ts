import dotenv from 'dotenv-flow';
import { z } from 'zod';

// Carrega as variáveis de ambiente baseadas no NODE_ENV
// (.env, .env.development, .env.staging, .env.production)
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production', 'test']).default('development'),
  PORT: z.string().default('3000'),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string(),
  JWT_REFRESH_SECRET: z.string().default('super-refresh-secret-key'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  FRONTEND_URL: z.string().optional(),
  REDIS_URL: z.string().optional(),
  RATE_LIMIT_LOGIN_MAX: z.string().default('5'),
  RATE_LIMIT_API_MAX: z.string().default('1000'),
  RATE_LIMIT_REFRESH_MAX: z.string().default('20'),
  RATE_LIMIT_PARSE_MAX: z.string().default('30'),
  WHITELIST_IPS: z.string().optional(),
  TRUST_PROXY: z.string().optional(),
  LOG_LEVEL: z.string().optional(),
  BACKUP_DIR: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  STORAGE_ENDPOINT: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'production') {
    if (data.JWT_SECRET.length < 32 || data.JWT_SECRET === 'change-me' || data.JWT_SECRET === 'dev-secret') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Em ambiente de produção, JWT_SECRET deve ter ao menos 32 caracteres e ser forte.',
        path: ['JWT_SECRET']
      });
    }
    if (!data.REDIS_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Em ambiente de produção, REDIS_URL é obrigatório (necessário para rate limiting e filas).',
        path: ['REDIS_URL']
      });
    }
    if (!data.FRONTEND_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Em ambiente de produção, FRONTEND_URL é obrigatório para configurar CORS.',
        path: ['FRONTEND_URL']
      });
    }
  }
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Falha na validação das variáveis de ambiente:', _env.error.format());
  process.exit(1);
}

export const env = _env.data;
