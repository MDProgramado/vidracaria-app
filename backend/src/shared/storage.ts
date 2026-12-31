import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { env } from '../config/env';
import { companyIdDoContexto, currentCompanyId } from './companyContext';

/**
 * Arquivos por empresa (etapa 4, seção 7.5 do desenho).
 *
 * Todo arquivo fica em `companies/<companyId>/<pasta>/<uuid><ext>`, no disco
 * (PASTA_DOS_ARQUIVOS) ou no S3. O banco guarda `/api/arquivos/<chave>`, e só a
 * rota com login (modules/arquivos) entrega o arquivo, à empresa dona dele.
 * O servidor também só lê e apaga arquivos da empresa do contexto.
 */
export const PASTA_DOS_ARQUIVOS = path.join(process.cwd(), 'uploads');
/** Fora de qualquer rota: certificados fiscais. */
export const PASTA_PRIVADA = path.join(process.cwd(), 'privado');
export const PREFIXO_DA_URL = '/api/arquivos/';

export type PastaDeArquivo = 'anexos' | 'imagens' | 'pdfs' | 'fotos/raw' | 'fotos/optimized' | 'fotos/thumbs';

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

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const CHAVE_VALIDA = new RegExp(`^companies/(${UUID})/[A-Za-z0-9_./-]+$`);

/** A chave dentro de `/api/arquivos/<chave>`, ou null se a URL não for dessas. */
export function chaveDaUrl(url: string): string | null {
  if (!url || !url.startsWith(PREFIXO_DA_URL)) return null;
  return url.slice(PREFIXO_DA_URL.length);
}

/** A chave é de um arquivo da empresa e não tem nenhum desvio de caminho. */
export function chaveEhDaEmpresa(chave: string, companyId: string): boolean {
  const casou = CHAVE_VALIDA.exec(chave);
  if (!casou || casou[1] !== companyId) return false;
  return chave.split('/').every((parte) => parte !== '' && parte !== '.' && parte !== '..');
}

/** Caminho no disco de uma chave já conferida, sem sair da pasta base. */
export function caminhoNoDisco(pastaBase: string, chave: string): string | null {
  const destino = path.resolve(pastaBase, chave);
  return destino.startsWith(pastaBase + path.sep) ? destino : null;
}

function extensaoSegura(nome: string): string {
  const ext = path.extname(nome).toLowerCase();
  return /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : '';
}

/** A chave de um arquivo da empresa do contexto, se a URL for dela. */
function chaveDoContexto(url: string): string | null {
  const companyId = companyIdDoContexto();
  const chave = chaveDaUrl(url);
  if (!companyId || !chave || !chaveEhDaEmpresa(chave, companyId)) return null;
  return chave;
}

async function gravar(chave: string, buffer: Buffer, contentType: string): Promise<void> {
  if (s3Client && env.S3_BUCKET) {
    await s3Client.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: chave, Body: buffer, ContentType: contentType }));
    return;
  }
  const destino = caminhoNoDisco(PASTA_DOS_ARQUIVOS, chave);
  if (!destino) throw new Error('Caminho de arquivo inválido');
  await fs.promises.mkdir(path.dirname(destino), { recursive: true });
  await fs.promises.writeFile(destino, buffer);
}

/** Lê pela chave, sem conferir a empresa: quem chama já conferiu. */
export async function lerPelaChave(chave: string): Promise<Buffer | null> {
  if (s3Client && env.S3_BUCKET) {
    try {
      const data = await s3Client.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: chave }));
      const body = data.Body as { transformToByteArray(): Promise<Uint8Array> };
      return Buffer.from(await body.transformToByteArray());
    } catch {
      return null;
    }
  }
  const origem = caminhoNoDisco(PASTA_DOS_ARQUIVOS, chave);
  if (!origem) return null;
  try {
    return await fs.promises.readFile(origem);
  } catch {
    return null;
  }
}

export const storage = {
  /** Grava um arquivo da empresa do contexto e devolve `/api/arquivos/<chave>`. */
  async saveFile(file: { buffer: Buffer; originalname: string; mimetype: string }, pasta: PastaDeArquivo): Promise<string> {
    const chave = `companies/${currentCompanyId()}/${pasta}/${crypto.randomUUID()}${extensaoSegura(file.originalname)}`;
    await gravar(chave, file.buffer, file.mimetype);
    return `${PREFIXO_DA_URL}${chave}`;
  },

  /** Lê um arquivo da empresa do contexto. URL de outra empresa, ou de fora, dá null. */
  async getFile(fileUrl: string): Promise<{ buffer: Buffer; contentType?: string } | null> {
    const chave = chaveDoContexto(fileUrl);
    if (!chave) return null;
    const buffer = await lerPelaChave(chave);
    return buffer ? { buffer, contentType: 'application/octet-stream' } : null;
  },

  /** Apaga um arquivo da empresa do contexto. Qualquer outra URL não faz nada. */
  async deleteFile(fileUrl: string): Promise<void> {
    const chave = chaveDoContexto(fileUrl);
    if (!chave) return;
    if (s3Client && env.S3_BUCKET) {
      await s3Client.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: chave })).catch(() => {});
      return;
    }
    const alvo = caminhoNoDisco(PASTA_DOS_ARQUIVOS, chave);
    if (alvo) await fs.promises.unlink(alvo).catch(() => {});
  },

  /**
   * Grava o certificado fiscal na pasta privada da empresa, fora de qualquer
   * rota. Devolve `privado:<chave>`, que não é URL.
   */
  async salvarCertificado(buffer: Buffer, ext: '.pfx' | '.p12'): Promise<string> {
    const chave = `companies/${currentCompanyId()}/certificados/certificado_${crypto.randomUUID()}${ext}`;
    const destino = caminhoNoDisco(PASTA_PRIVADA, chave);
    if (!destino) throw new Error('Caminho de certificado inválido');
    await fs.promises.mkdir(path.dirname(destino), { recursive: true });
    await fs.promises.writeFile(destino, buffer, { mode: 0o600 });
    return `privado:${chave}`;
  },
};
