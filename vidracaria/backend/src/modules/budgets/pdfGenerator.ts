import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { formatCurrency, formatDate, formatBudgetNumber } from '../../shared/formatters';
import { COLORS, PDF_LAYOUT } from '../../shared/designTokens';
import { storage } from '../../shared/storage';
import { logger } from '../../shared/logger';

// A4 in points (595.28 × 841.89)
const PW = 595.28;              // Page width
const PH = 841.89;              // Page height
const MARGIN: number = PDF_LAYOUT.MARGIN;
const CW = PW - MARGIN * 2;    // Content width

const GAP: number = PDF_LAYOUT.SECTION_GAP;
const LINE_W: number = PDF_LAYOUT.DIVIDER_WIDTH;
const BODY = 10;               // Body font size
const TOTAL = 30;              // Total value size (grande, editorial)
const SERIF = 'Fraunces-SemiBold';
const SANS = 'SpaceGrotesk-Regular';
const SANS_MEDIUM = 'SpaceGrotesk-Medium';

// ─── Fontes estáticas (faces da identidade; nunca fonte variável) ───
const FONT_DIR = path.join(__dirname, 'fonts');
const FONTS = [
  { name: 'Fraunces-Medium',      file: 'Fraunces-Medium.ttf' },
  { name: 'Fraunces-SemiBold',    file: 'Fraunces-SemiBold.ttf' },
  { name: 'SpaceGrotesk-Regular', file: 'SpaceGrotesk-Regular.ttf' },
  { name: 'SpaceGrotesk-Medium',  file: 'SpaceGrotesk-Medium.ttf' },
] as const;

// Fallback guarantee text used when no dynamic source is configured.
const DEFAULT_GARANTIA = 'Garantia de 12 meses sobre o serviço realizado';

export interface PdfGeneratorOptions {
  companyLogo?: string;
  requireLogo?: boolean;
  company?: {
    name?: string;
    cnpj?: string;
    phone?: string;
    email?: string;
    address?: string;
    logo_url?: string;
    instagram?: string;
    owner_name?: string;
    owner_role?: string;
  };
}

// ═══════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════

function validityDate(createdAt: string | Date | undefined, days: number): string {
  const base = createdAt ? new Date(createdAt) : new Date();
  if (isNaN(base.getTime())) return formatDate(new Date());
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

function fmtNum(n: number | string | null | undefined): number {
  const v = Number(n);
  return isNaN(v) ? 0 : v;
}

/**
 * Parse a numeric payment split such as "60/40", "60%/40%", "50/50".
 * Returns [leftPct, rightPct] or null when not applicable.
 */
function parsePaymentSplit(cond: string | null | undefined): [number, number] | null {
  if (!cond) return null;
  const m = cond.replace(/%/g, '').match(/^\s*(\d{1,3})\s*\/\s*(\d{1,3})\s*$/);
  if (!m) return null;
  const a = parseInt(m[1], 10);
  const b = parseInt(m[2], 10);
  if (isNaN(a) || isNaN(b) || a + b !== 100) return null;
  return [a, b];
}

/** Split an observation/payment-instructions string into a bullet list of lines. */
function lines(text: string | null | undefined): string[] {
  if (!text) return [];
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
}

/** Ensure y has room; if not, add a page and return new y. */
function ensureSpace(doc: PDFKit.PDFDocument, y: number, needed: number): number {
  if (y + needed > PH - MARGIN - 10) {
    doc.addPage();
    return MARGIN;
  }
  return y;
}

/** Desenha uma linha horizontal divisória em toda a largura do conteúdo. */
function thinRule(doc: PDFKit.PDFDocument, y: number): number {
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .strokeColor(COLORS.divider)
     .stroke()
     .restore();
  return y;
}

/** Rodapé editorial (página corrente) — microlabel + contato discreto. */
function pageFooter(doc: PDFKit.PDFDocument, companyName: string, co: any): void {
  const y = PH - MARGIN - 18;
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .strokeColor(COLORS.divider)
     .stroke()
     .restore();

  const left = `${companyName.toUpperCase()}  ·  ORÇAMENTO`;
  doc.font(SANS).fontSize(7.5).fillColor(COLORS.graphite);
  doc.text(left, MARGIN, y + 5, { characterSpacing: 1.2, width: CW / 2, lineBreak: false });

  const contact: string[] = [];
  if (co.phone) contact.push(co.phone);
  if (co.instagram) contact.push(`@${co.instagram.replace(/^@/, '')}`);
  const right = contact.join('  ·  ');
  if (right) {
    doc.text(right, MARGIN + CW / 2, y + 5, { characterSpacing: 0.6, width: CW / 2, align: 'right', lineBreak: false });
  }
}

/** Microlabel editorial — heading ÚNICO de seção em caixa alta, tracking generoso.
 *  (Antes havia dois textos na mesma faixa — o título serifado e o label tracked —
 *  sobrepostos; agora só o label editorial, seguido de regra fina.) */
function sectionTitle(doc: PDFKit.PDFDocument, y: number, text: string): number {
  y = ensureSpace(doc, y, 50);
  doc.font(SANS_MEDIUM).fontSize(7.5).fillColor(COLORS.graphite);
  doc.text(text.toUpperCase(), MARGIN, y, {
    width: CW, characterSpacing: 2.4, lineBreak: false,
  });
  doc.save().moveTo(MARGIN, y + 14).lineTo(MARGIN + CW, y + 14).lineWidth(LINE_W).strokeColor(COLORS.divider).stroke().restore();
  return y + 24;
}

/**
 * Carrega o buffer da imagem resolvida de cada item (_pdfImage.url) para que o
 * desenho síncrono do PDF possa inseri-la. Falha de leitura → sem imagem.
 */
async function resolveItemImageBuffers(budget: any): Promise<void> {
  const items = budget?.items;
  if (!items || !Array.isArray(items)) return;

  for (const item of items) {
    const img = item?._pdfImage;
    if (!img?.url) continue;
    try {
      const file = await storage.getFile(img.url);
      if (file && file.buffer && file.buffer.length > 0) {
        img.buffer = file.buffer;
      }
    } catch {
      // falha de leitura: item fica sem imagem, nunca quebra o PDF
    }
  }
}

/** Valores placeholder usados no seed da configuração — nunca impressos no PDF. */
const CONFIG_PLACEHOLDERS = new Set<string>([
  'minha vidraçaria',
  '(00) 00000-0000',
]);

/** Remove placeholder/em branco; devolve o valor real ou undefined. */
function cleanConfigValue(v: string | null | undefined): string | undefined {
  if (!v) return undefined;
  const t = v.trim();
  if (!t || CONFIG_PLACEHOLDERS.has(t.toLowerCase())) return undefined;
  return t;
}

/**
 * Resolve a logo para buffer (storage S3/local primeiro; path de arquivo como
 * fallback; Buffer já pronto usado direto). Não lança — quem decide se a falha
 * é erro ou warning é o chamador (requireLogo).
 */
async function resolveLogoBuffer(logo: string | Buffer): Promise<{ buffer?: Buffer; source: string }> {
  if (Buffer.isBuffer(logo)) {
    return { buffer: logo, source: 'buffer' };
  }
  if (!logo) return { source: '' };
  try {
    const file = await storage.getFile(logo as string);
    if (file && file.buffer && file.buffer.length > 0) {
      return { buffer: file.buffer, source: logo as string };
    }
  } catch {
    // tenta como path de arquivo local
  }
  try {
    if (fs.existsSync(logo as string)) {
      return { buffer: fs.readFileSync(logo as string), source: logo as string };
    }
  } catch {
    // mantém vazio — chamador loga
  }
  return { source: logo as string };
}

// ═══════════════════════════════════════
// MAIN EXPORT
// ═══════════════════════════════════════
export async function generateBudgetPdf(budget: any, options: PdfGeneratorOptions = {}): Promise<Buffer> {
  return new Promise(async (resolve, reject) => {
    try {
      // Pre-carrega o buffer da imagem de cada item (Fonte 2 aprovado → Fonte 1).
      // Falha de leitura nunca quebra o PDF: o item fica sem imagem (preferível a
      // imagem genérica/quebrada).
      await resolveItemImageBuffers(budget);

      const logo = options.companyLogo || options.company?.logo_url || budget.company_logo;
      const requireLogo = options.requireLogo || budget.require_logo;
      if (requireLogo && !logo) {
        throw new Error('Logo da empresa não configurada');
      }

      // Logo resolvida para buffer ANTES de desenhar. Nunca vira caixa vazia
      // silenciosa: carregamento falho gera warning explícito (ou erro se a
      // logo é obrigatória). Mesmo princípio do fallback de fonte.
      const logoRes = logo ? await resolveLogoBuffer(logo) : null;
      if (requireLogo && logoRes && !logoRes.buffer) {
        throw new Error('Logo da empresa não pôde ser carregada — verifique logo_url/storage');
      }
      if (logo && (!logoRes || !logoRes.buffer)) {
        logger.warn(`[PDF] Logo "${logo}" não pôde ser carregada — monograma KM usado no lugar`);
      }

      // Dados da empresa saindo da config REAL (company_settings). Valores
      // placeholder/em branco não são impressos — nada de "Minha Vidraçaria" ou
      // "(00) 00000-0000" fixados no documento.
      const rawCo = options.company || {};
      const co: any = {};
      const fields = ['name', 'cnpj', 'phone', 'email', 'address', 'instagram', 'owner_name', 'owner_role'] as const;
      for (const f of fields) co[f] = cleanConfigValue(rawCo[f]);
      if (!co.name && rawCo.name) {
        logger.warn('[PDF] company_settings.name é placeholder/em branco — configure os dados reais da empresa');
      }

      const companyName = co.name || 'Vidraçaria System';
      const validDays = Number(budget.validity_days) || 7;

      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        bufferPages: true,
        info: {
          Title: `Orçamento ${formatBudgetNumber(budget.number, budget.id)}`,
          Author: companyName,
          Subject: 'Orçamento de serviço',
          Creator: 'Vidraçaria System',
        },
      });

      // Registrar faces estáticas. NUNCA cair em Helvetica silenciosamente:
      // se faltar arquivo, avisa no log para diagnóstico.
      for (const f of FONTS) {
        const fp = path.join(FONT_DIR, f.file);
        if (fs.existsSync(fp)) {
          doc.registerFont(f.name, fp);
        } else {
          // Fallback NUNCA é silencioso: aviso explícito para diagnóstico.
          logger.warn(`[PDF] Fonte ${f.name} não encontrada em ${fp} — usando fallback automático do PDFKit`);
        }
      }

      const bufs: Buffer[] = [];
      doc.on('data', bufs.push.bind(bufs));
      doc.on('end', () => resolve(Buffer.concat(bufs)));

      let y = MARGIN;

      // ─── MARCA (logotipo minimalista) ───
      y = drawBrand(doc, y, companyName, logoRes?.buffer, budget);

      // ─── CLIENTE ───
      y = drawClientBlock(doc, y, budget);

      // ─── ESCOPO DO SERVIÇO ───
      y = drawScope(doc, y, budget);

      // ─── INVESTIMENTO TOTAL ───
      y = drawInvestment(doc, y, budget);

      // ─── CONDIÇÕES COMERCIAIS ───
      y = drawTerms(doc, y, budget, co, validDays);

      // ─── OBSERVAÇÕES ───
      if (budget.obs) {
        y = drawObs(doc, y, budget.obs);
      }

      // ─── ASSINATURA E CONTATO (last page only) ───
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(range.start + i);
        pageFooter(doc, companyName, co);
      }
      doc.switchToPage(range.start + range.count - 1);
      drawSignature(doc, companyName, co);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ═══════════════════════════════════════
// MARCA — cabeçalho com monograma "KM" e moldura de vidro
// ═══════════════════════════════════════
function drawBrand(
  doc: PDFKit.PDFDocument, y: number,
  companyName: string, logoBuffer?: Buffer, budget?: any
): number {
  const innerY = y - 4;

  // Logo à esquerda (buffer já resolvido; falha aqui é desenhada sem caixa
  // vazia PURO — o monograma KM ocupa o espaço e o warning já foi emitido).
  let monoX = MARGIN;
  if (logoBuffer && logoBuffer.length > 0) {
    try {
      doc.save().image(logoBuffer, MARGIN + 2, innerY + 4, {
        fit: [60, 28],
        valign: 'center',
      }).restore();
      monoX = MARGIN + 78;
    } catch (err: any) {
      logger.warn(`[PDF] Falha ao desenhar a logo: ${err.message}`);
      monoX = MARGIN;
    }
  }

  // Monograma "KM" em retângulo de vidro (desenho vetorial explícito)
  const monoW = 22;
  const monoH = 30;
  drawKMMark(doc, monoX, innerY + 2, monoW, monoH);

  // Coluna de título com posição FIXA: nunca depende de a logo existir, então
  // o subtítulo nunca colide com o microlabel "ORÇAMENTO · nº · data".
  const titleX = MARGIN + 148;
  const titleW = CW - (titleX - MARGIN);

  // Microlabel superior — documento · número · data (largura limitada até o titleX)
  doc.font(SANS_MEDIUM).fontSize(8.5).fillColor(COLORS.graphite);
  doc.text(
    `ORÇAMENTO · ${formatBudgetNumber(budget?.number, budget?.id)} · ${formatDate(budget?.created_at)}`,
    MARGIN, innerY + 22,
    { width: titleX - MARGIN - 8, characterSpacing: 0.8, lineBreak: false, ellipsis: true },
  );

  // Nome da empresa — serifada editorial (Fraunces) com tracking apertado
  doc.font(SERIF).fontSize(15).fillColor(COLORS.ink);
  doc.text(companyName.toUpperCase(), titleX, innerY + 2, {
    width: titleW, characterSpacing: 0.6, lineBreak: false, height: 20, ellipsis: true,
  });

  // Subtexto editorial "vidro arquitetônico sob medida"
  doc.font(SANS).fontSize(7.5).fillColor(COLORS.graphite);
  doc.text('VIDRO ARQUITETÔNICO SOB MEDIDA', titleX, innerY + 22, {
    width: titleW, characterSpacing: 1.6, lineBreak: false,
  });

  // Regra fina sob o bloco
  thinRule(doc, innerY + 46);

  return innerY + 46;
}

/** Desenha o marcador "KM" — retângulo de vidro com divisória horizontal. */
function drawKMMark(doc: PDFKit.PDFDocument, x: number, y: number, w: number, h: number): void {
  doc.save();
  doc.rect(x, y, w, h).lineWidth(1.2).strokeColor(COLORS.ink).stroke();
  doc.moveTo(x, y + h / 2).lineTo(x + w, y + h / 2).lineWidth(0.8).strokeColor(COLORS.graphite).stroke();
  doc.restore();
}

// ═══════════════════════════════════════
// CLIENTE + LOCAL DO SERVIÇO
// ═══════════════════════════════════════
function clientAddress(client: any): string {
  if (!client) return '';
  const parts: string[] = [];
  const street = client.billing_street || client.address || '';
  const number = client.billing_number || '';
  const comp = client.billing_complement || '';
  const nbhd = client.billing_neighborhood || '';
  const city = client.billing_city || '';
  const state = client.billing_state || '';
  if (street) parts.push(comp ? `${street}, ${number} - ${comp}` : `${street}, ${number}`);
  else if (number) parts.push(number);
  if (nbhd) parts.push(nbhd);
  if (city) parts.push(state ? `${city} - ${state}` : city);
  return parts.join(' - ');
}

function drawClientBlock(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  if (!budget.client) return y;

  y = ensureSpace(doc, y, 110);

  y = sectionTitle(doc, y, 'Cliente');

  doc.font(SERIF).fontSize(16).fillColor(COLORS.ink);
  doc.text(budget.client.name || '—', MARGIN, y, { width: CW });

  const clientLines: string[] = [];
  if (budget.client.document || budget.client.cpf_cnpj) {
    clientLines.push(`CPF/CNPJ: ${budget.client.document || budget.client.cpf_cnpj}`);
  }
  if (budget.client.phone) {
    clientLines.push(`Tel: ${budget.client.phone}`);
  }
  const addr = clientAddress(budget.client);
  if (addr) clientLines.push(addr);

  if (clientLines.length > 0) {
    doc.font(SANS).fontSize(BODY).fillColor(COLORS.graphite);
    doc.text(clientLines.join('    ·    '), MARGIN, y + 20, { width: CW, lineGap: 3 });
  }
  y += 20 + (clientLines.length > 0 ? 20 + (clientLines.length - 1) * 15 : 0);

  return y + GAP;
}

function drawScope(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  y = sectionTitle(doc, y, 'Escopo do serviço');
  const items = budget.items;
  if (!items || !Array.isArray(items) || items.length === 0) {
    doc.font(SANS).fontSize(BODY).fillColor(COLORS.graphite);
    doc.text('Nenhum item no orçamento.', MARGIN, y, { width: CW });
    return y + 18 + GAP;
  }

  items.forEach((item: any, i: number) => {
    const desc = item.description || 'Item sem descrição';
    const img = item._pdfImage;
    const hasImg = Boolean(img?.buffer && img.buffer.length > 0);

    const IMG_W = 170;
    const IMG_MAX_H = 122;
    y = ensureSpace(doc, y, hasImg ? 190 : 42);

    // Número de item (marca editorial)
    doc.font(SANS_MEDIUM).fontSize(11).fillColor(COLORS.graphite);
    doc.text(String(i + 1).padStart(2, '0'), MARGIN, y + 2, { width: 40 });

    // Descrição (largura menor quando há imagem à direita)
    const priceW = 110;
    const descW = CW - 44 - (hasImg ? IMG_W + 14 : priceW);
    doc.font(SANS).fontSize(BODY).fillColor(COLORS.ink);
    doc.text(desc, MARGIN + 44, y + 2, { width: descW, lineGap: 2 });
    const descH = doc.heightOfString(desc, { width: descW, lineGap: 2 });

    // Preço unitário alinhado à direita
    if (item.unit_price != null) {
      doc.font(SANS).fontSize(BODY).fillColor(COLORS.ink);
      doc.text(formatCurrency(item.unit_price), MARGIN + CW - priceW, y + 2, {
        width: priceW, align: 'right', lineBreak: false,
      });
    }

    let blockY = y + Math.max(descH + 10, 26);

    // Imagem de referência/simulação do item (borda 1px divider, sem sombra).
    if (hasImg) {
      const imgX = MARGIN + CW - IMG_W;
      const imgY = blockY + 4;

      // Dimensões reais da imagem para enquadrar a borda junto aos pixels.
      const anyDoc = doc as any;
      let drawW = IMG_W;
      let drawH = IMG_MAX_H;
      try {
        const meta = anyDoc.openImage(img.buffer);
        if (meta && meta.width > 0 && meta.height > 0) {
          const aspect = meta.height / meta.width;
          drawH = Math.min(IMG_MAX_H, IMG_W * aspect);
        }
      } catch {
        // mantém a caixa padrão
      }

      doc.save()
         .image(img.buffer, imgX + (IMG_W - drawW) / 2, imgY, { width: drawW, height: drawH })
         .restore();

      // Borda fina de 1px na cor divider (nunca rect sombreado nem sombra).
      doc.save()
         .rect(imgX, imgY, IMG_W, drawH)
         .lineWidth(1)
         .strokeColor(COLORS.divider)
         .stroke()
         .restore();

      // Legenda da imagem (obrigatória; Fonte 2 não pode parecer garantia).
      const caption = img.caption || '';
      if (caption) {
        const capY = imgY + drawH + 3;
        doc.font(SANS).fontSize(6.8).fillColor(COLORS.graphite);
        doc.text(caption, imgX, capY, { width: IMG_W, lineGap: 1, lineBreak: true });
        blockY = capY + doc.heightOfString(caption, { width: IMG_W, lineGap: 1 }) + 6;
      } else {
        blockY = imgY + drawH + 10;
      }
    }

    // Linha separadora fina entre itens
    y = thinRule(doc, blockY);
  });

  return y + GAP - 4;
}

function drawInvestment(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  y = sectionTitle(doc, y, 'Investimento total');

  // Display area com moldura fina e fundo papel
  const boxY = y - 4;
  const boxH = 84;
  const radius = PDF_LAYOUT.ROUNDED_RECT_RADIUS;
  doc.save()
     .roundedRect(MARGIN, boxY, CW, boxH, radius)
     .lineWidth(LINE_W)
     .strokeColor(COLORS.divider)
     .stroke()
     .restore();

  doc.save()
     .roundedRect(MARGIN, boxY, CW, boxH, radius)
     .fillColor(COLORS.paper)
     .fill()
     .restore();

  // Borda à esquerda (linha de destaque editorial)
  doc.save()
     .moveTo(MARGIN, boxY)
     .lineTo(MARGIN, boxY + boxH)
     .lineWidth(2)
     .strokeColor(COLORS.ink)
     .stroke()
     .restore();

  const labelX = MARGIN + 20;
  doc.font(SANS_MEDIUM).fontSize(11).fillColor(COLORS.graphite);
  doc.text('Valor total do serviço', labelX, boxY + 14, { width: CW - 40 });

  doc.font(SERIF).fontSize(TOTAL).fillColor(COLORS.ink);
  doc.text(formatCurrency(budget.total), labelX, boxY + 28, { width: CW - 40 });

  // Validade do total em microlabel
  const validDays = Number(budget.validity_days) || 7;
  doc.font(SANS).fontSize(8).fillColor(COLORS.graphite);
  doc.text(`Validade: até ${validityDate(budget.created_at, validDays)}`, labelX, boxY + boxH - 16, {
    width: CW - 40,
  });

  return boxY + boxH + GAP;
}

function drawTerms(
  doc: PDFKit.PDFDocument, y: number, budget: any, co: any, validDays: number
): number {
  y = sectionTitle(doc, y, 'Condições comerciais');
  y = ensureSpace(doc, y, 130);

  const total = fmtNum(budget.total);
  const cond: string | undefined = budget.payment_condition;

  // ── PAGAMENTO ──
  const paymentLines: string[] = [];
  const split = parsePaymentSplit(cond);
  if (split) {
    const [a, b] = split;
    paymentLines.push(`${a}% na aprovação: ${formatCurrency((total * a) / 100)}`);
    paymentLines.push(`${b}% na conclusão: ${formatCurrency((total * b) / 100)}`);
  } else if (cond) {
    paymentLines.push(cond);
  } else {
    paymentLines.push('50% na aprovação: ' + formatCurrency(total / 2));
    paymentLines.push('50% na conclusão: ' + formatCurrency(total / 2));
  }

  // ── PRAZO ──
  const prazoLines: string[] = [];
  prazoLines.push(`${validDays} dias úteis após aprovação`);
  prazoLines.push(`Validade até ${validityDate(budget.created_at, validDays)}`);

  // ── GARANTIA ──
  const garantiaLines = lines(co.payment_instructions);
  const garantia = (garantiaLines.length > 0 ? garantiaLines : [DEFAULT_GARANTIA]);

  const colCount = 3;
  const colGap = 24;
  const colW = (CW - colGap * (colCount - 1)) / colCount;

  const colData: { title: string; rows: string[] }[] = [
    { title: 'Pagamento', rows: paymentLines },
    { title: 'Prazo', rows: prazoLines },
    { title: 'Garantia', rows: garantia },
  ];

  colData.forEach((col, i) => {
    const x = MARGIN + i * (colW + colGap);
    doc.font(SANS_MEDIUM).fontSize(9.5).fillColor(COLORS.ink);
    doc.text(col.title.toUpperCase(), x, y, { width: colW, characterSpacing: 1.4, lineBreak: false });

    let cy = y + 16;
    for (const row of col.rows) {
      doc.font(SANS).fontSize(BODY).fillColor(COLORS.ink);
      doc.text(row, x, cy, { width: colW, lineGap: 3 });
      cy += doc.heightOfString(row, { width: colW, lineGap: 3 }) + 2;
    }
  });

  // Regra fina sob a grade de 3 colunas
  const rowsUsed = Math.max(paymentLines.length, prazoLines.length, garantiaLines.length);
  y += 16 + rowsUsed * 18 + 10;
  thickRule(doc, y);

  return y + GAP;
}

/** Regra mais espessa (fim de bloco editorial). */
function thickRule(doc: PDFKit.PDFDocument, y: number): number {
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(1.2)
     .strokeColor(COLORS.ink)
     .stroke()
     .restore();
  return y;
}

function drawObs(doc: PDFKit.PDFDocument, y: number, obs: string): number {
  y = sectionTitle(doc, y, 'Observações');

  const obsLines = lines(obs);
  if (obsLines.length === 0) {
    doc.font(SANS).fontSize(BODY).fillColor(COLORS.graphite);
    doc.text('-  ', MARGIN, y, { width: CW });
    return y + 18 + GAP;
  }

  for (const l of obsLines) {
    y = ensureSpace(doc, y, 24);
    doc.font(SANS).fontSize(BODY).fillColor(COLORS.ink);
    doc.text(`-  ${l}`, MARGIN, y + 2, { width: CW - 12, lineGap: 2 });
    y += doc.heightOfString(`-  ${l}`, { width: CW - 12, lineGap: 2 }) + 4;
  }

  return y + GAP;
}

// ═══════════════════════════════════════
// ASSINATURA E CONTATO (footer — last page only)
// ═══════════════════════════════════════
function drawSignature(doc: PDFKit.PDFDocument, companyName: string, co: any): void {
  const y = PH - MARGIN - 126;
  const halfW = CW / 2;

  // Regra fina acima da assinatura
  thinRule(doc, y);

  const ownerName = co.owner_name || '';
  const ownerRole = co.owner_role || '';

  const sigY = y + 12;

  // Left: signature block (dashed line + name/role)
  doc.font(SANS_MEDIUM).fontSize(8).fillColor(COLORS.graphite);
  doc.text('Assinatura do responsável', MARGIN, sigY, { width: halfW - 20, characterSpacing: 1.4 });

  const dashY = sigY + 16;
  let dx = MARGIN;
  while (dx < MARGIN + halfW - 20) {
    doc.moveTo(dx, dashY).lineTo(dx + 14, dashY).lineWidth(LINE_W).strokeColor(COLORS.divider).stroke();
    dx += 20;
  }

  if (ownerName) {
    doc.font(SERIF).fontSize(11.5).fillColor(COLORS.ink);
    doc.text(ownerName, MARGIN, dashY + 8, { width: halfW - 20 });
  }
  if (ownerRole || companyName) {
    doc.font(SANS).fontSize(8).fillColor(COLORS.graphite);
    doc.text([ownerRole, companyName].filter(Boolean).join('  ·  '), MARGIN, dashY + 22, {
      width: halfW - 20, characterSpacing: 0.4,
    });
  }

  // Right: contact block com identidade editorial
  const cx = MARGIN + halfW + 20;
  const cw = halfW - 20;
  doc.font(SANS_MEDIUM).fontSize(8).fillColor(COLORS.graphite);
  doc.text('CONTATO', cx, sigY, { width: cw, characterSpacing: 1.4, lineBreak: false });

  const contactParts: string[] = [];
  if (co.phone) contactParts.push(co.phone);
  if (co.email) contactParts.push(co.email);
  if (co.instagram) contactParts.push(`@${co.instagram.replace(/^@/, '')}`);
  if (contactParts.length === 0) contactParts.push(companyName);

  doc.font(SANS).fontSize(9).fillColor(COLORS.ink);
  doc.text(contactParts.join('\n'), cx, sigY + 16, {
    width: cw, lineGap: 3,
  });

  if (co.address) {
    doc.font(SANS).fontSize(9).fillColor(COLORS.ink);
    doc.text(co.address, cx, sigY + 16 + contactParts.length * 13 + 4, {
      width: cw, lineGap: 3,
    });
  }

  const footY = PH - MARGIN - 34;
  doc.font(SANS).fontSize(7.5).fillColor(COLORS.graphite);
  doc.text('Documento gerado eletronicamente pelo Sistema Vidraçaria.', MARGIN, footY, {
    width: CW, align: 'center', characterSpacing: 0.6,
  });
}


