/**
 * Etapa 4: cada arquivo é de uma empresa e só abre com login dessa empresa
 * (seções 7.5 e 9 do desenho).
 */
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import app from '../../../app';
import { storage, PASTA_DOS_ARQUIVOS, PASTA_PRIVADA } from '../../../shared/storage';
import { processUpload } from '../../../shared/imageProcessor';
import { runAsCompany } from '../../../shared/companyContext';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { generateBudgetPdf } from '../../budgets/pdfGenerator';
import { generateFinanceReportPdf } from '../../finance/financeReportPdf';

/** O pdfkit grava cada imagem embutida como um XObject de imagem. */
const temImagem = (pdf: Buffer) => pdf.includes('/Subtype /Image');

const ORCAMENTO = {
  id: 'orcamento-do-teste',
  created_at: new Date().toISOString(),
  status: 'APROVADO',
  validity_days: 15,
  client: { name: 'Cliente do teste', phone: '71999990000' },
  items: [{ description: 'Vidro 8mm', quantity: 1, unit: 'm2', unit_price: 100, total_price: 100 }],
  subtotal: 100,
  total: 100,
};

const RELATORIO = {
  receivables: [],
  summary: { total_open: 0, total_overdue: 0, total_received: 0 },
  filters: { period: 'mes', status: 'todos' },
};

type Empresa = { companyId: string; userId: string; token: string };

describe('arquivos por empresa (etapa 4)', () => {
  let A: Empresa;
  let B: Empresa;
  let png: Buffer;
  let urlDeA: string;
  let urlDeB: string;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Arquivos A');
    B = await criarEmpresaDeTeste('Arquivos B');
    png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#3366ff' } }).png().toBuffer();
    urlDeA = await runAsCompany(A.companyId, () =>
      storage.saveFile({ buffer: png, originalname: 'foto.png', mimetype: 'image/png' }, 'imagens'),
    );
    urlDeB = await runAsCompany(B.companyId, () =>
      storage.saveFile({ buffer: png, originalname: 'foto-de-b.png', mimetype: 'image/png' }, 'imagens'),
    );
  });

  afterAll(async () => {
    for (const e of [A, B]) {
      for (const pasta of [PASTA_DOS_ARQUIVOS, PASTA_PRIVADA]) {
        fs.rmSync(path.join(pasta, 'companies', e.companyId), { recursive: true, force: true });
      }
      await apagarEmpresaDeTeste(e.companyId);
    }
  });

  it('arquivo salvo por A fica na pasta de A e abre para A', async () => {
    const id = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
    expect(urlDeA).toMatch(new RegExp(`^/api/arquivos/companies/${A.companyId}/imagens/${id}\\.png$`));
    const nome = path.basename(urlDeA);
    expect(fs.existsSync(path.join(PASTA_DOS_ARQUIVOS, 'companies', A.companyId, 'imagens', nome))).toBe(true);

    const res = await request(app).get(urlDeA).set('Authorization', `Bearer ${A.token}`).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^image\/png/);
    expect(res.headers['cache-control']).toContain('private');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.compare(res.body as Buffer, png)).toBe(0);
  });

  it('B não abre arquivo de A, nem sabendo o nome', async () => {
    const res = await request(app).get(urlDeA).set('Authorization', `Bearer ${B.token}`);
    expect(res.status).toBe(404);
  });

  it('sem login não abre', async () => {
    expect((await request(app).get(urlDeA)).status).toBe(401);
    const nome = path.basename(urlDeA);
    expect((await request(app).get(`/uploads/${nome}`)).status).toBe(404);
    expect((await request(app).get(`/uploads/companies/${A.companyId}/imagens/${nome}`)).status).toBe(404);
  });

  it('caminho torto dá 404', async () => {
    const tortos = [
      `/api/arquivos/companies/${A.companyId}/../${B.companyId}/imagens/x.png`,
      `/api/arquivos/companies/${A.companyId}/%2e%2e/${B.companyId}/imagens/x.png`,
      `/api/arquivos/companies%2f${A.companyId}%2fimagens%2fx.png`,
      `/api/arquivos/companies/${A.companyId}/imagens/..%5c..%5cx.png`,
      `/api/arquivos/companies/${A.companyId}/`,
      `/api/arquivos/../package.json`,
      `/api/arquivos/companies/${A.companyId}/..%2f${B.companyId}%2fimagens%2f${path.basename(urlDeB)}`,
    ];
    for (const url of tortos) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${A.token}`);
      expect({ url, status: res.status }).toEqual({ url, status: 404 });
    }
  });

  it('o servidor não lê arquivo de outra empresa', async () => {
    await runAsCompany(A.companyId, async () => {
      expect(await storage.getFile(urlDeB)).toBeNull();
      expect(await storage.getFile('/uploads/qualquer.png')).toBeNull();
      expect(await storage.getFile(urlDeA)).not.toBeNull();
      await storage.deleteFile(urlDeB);
    });
    const arquivoDeB = path.join(PASTA_DOS_ARQUIVOS, 'companies', B.companyId, 'imagens', path.basename(urlDeB));
    expect(fs.existsSync(arquivoDeB)).toBe(true);
  });

  it('certificado vai para a pasta privada', async () => {
    const antes = fs.existsSync(path.join(PASTA_DOS_ARQUIVOS, 'companies', A.companyId))
      ? fs.readdirSync(path.join(PASTA_DOS_ARQUIVOS, 'companies', A.companyId), { recursive: true }).length
      : 0;
    const caminho = await runAsCompany(A.companyId, () => storage.salvarCertificado(Buffer.from('pfx'), '.pfx'));
    expect(caminho).toMatch(new RegExp(`^privado:companies/${A.companyId}/certificados/certificado_.+\\.pfx$`));
    const chave = caminho.slice('privado:'.length);
    expect(fs.existsSync(path.join(PASTA_PRIVADA, chave))).toBe(true);
    const depois = fs.readdirSync(path.join(PASTA_DOS_ARQUIVOS, 'companies', A.companyId), { recursive: true }).length;
    expect(depois).toBe(antes);

    const res = await request(app).get(`/api/arquivos/${chave}`).set('Authorization', `Bearer ${A.token}`);
    expect(res.status).toBe(404);
  });

  it('o PDF do orçamento de A não carrega logo de B', async () => {
    const discoDeB = path.join(PASTA_DOS_ARQUIVOS, 'companies', B.companyId, 'imagens', path.basename(urlDeB));
    await runAsCompany(A.companyId, async () => {
      for (const logo of [urlDeB, discoDeB]) {
        await expect(
          generateBudgetPdf(ORCAMENTO, { company: { logo_url: logo }, requireLogo: true }),
        ).rejects.toThrow('Logo da empresa não pôde ser carregada');
        expect(temImagem(await generateBudgetPdf(ORCAMENTO, { company: { logo_url: logo } }))).toBe(false);
      }
      expect(temImagem(await generateBudgetPdf(ORCAMENTO, { company: { logo_url: urlDeA }, requireLogo: true }))).toBe(true);
    });
  });

  it('o relatório financeiro de A não carrega logo de B', async () => {
    const discoDeB = path.join(PASTA_DOS_ARQUIVOS, 'companies', B.companyId, 'imagens', path.basename(urlDeB));
    await runAsCompany(A.companyId, async () => {
      for (const logo of [urlDeB, discoDeB]) {
        const pdf = await generateFinanceReportPdf({ ...RELATORIO, company: { name: 'A', logo_url: logo } });
        expect({ logo, temImagem: temImagem(pdf) }).toEqual({ logo, temImagem: false });
      }
      const pdfDeA = await generateFinanceReportPdf({ ...RELATORIO, company: { name: 'A', logo_url: urlDeA } });
      expect(temImagem(pdfDeA)).toBe(true);
    });
  });

  it('fotos de visita e instalação vão para a pasta da empresa', async () => {
    const fotos = await runAsCompany(A.companyId, () => processUpload(png, 'x.png'));
    const base = `/api/arquivos/companies/${A.companyId}/fotos`;
    expect(fotos.originalUrl.startsWith(`${base}/raw/`)).toBe(true);
    expect(fotos.optimizedUrl.startsWith(`${base}/optimized/`)).toBe(true);
    expect(fotos.thumbnailUrl.startsWith(`${base}/thumbs/`)).toBe(true);
    for (const url of [fotos.originalUrl, fotos.optimizedUrl, fotos.thumbnailUrl]) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${A.token}`);
      expect({ url, status: res.status }).toEqual({ url, status: 200 });
    }
  });
});
