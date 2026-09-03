import PDFDocument from 'pdfkit';
import { formatCurrency, formatDate, formatBudgetNumber } from '../../shared/formatters';

// ═══════════════════════════════════════
// DESIGN TOKENS — Manutenção de Envidraçamento
// ═══════════════════════════════════════
const C = {
  primary:   '#0055A4', // Blue — section titles & highlighted total
  accent:    '#28A745', // Green — alternative highlight (reserved)
  text:      '#333333', // Main body text
  muted:     '#666666', // Secondary text
  light:     '#9AA5B1', // Footer / hints
  line:      '#D9DEE3', // Thin rule color
  white:     '#FFFFFF',
};

// A4 in points (595.28 × 841.89)
const MM = 2.8346;              // 1mm in points
const MARGIN = Math.round(17 * MM);   // 17mm ≈ 48pt
const PW = 595.28;              // Page width
const PH = 841.89;              // Page height
const CW = PW - MARGIN * 2;    // Content width ≈ 499pt

const GAP = 18;               // Section gap
const LINE_W = 0.7;           // Rule width
const BODY = 11;              // Body font size
const SECTION = 14;           // Section title size
const TOTAL = 16;             // Total value size

// Fallback guarantee text used when no dynamic source is configured.
// Can be overridden via company.payment_instructions (CONDIÇÕES COMERCIAIS → GARANTIA).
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

/** Format date as "06 de agosto de 2026" */
function formatDateLong(dateVal: string | Date | null | undefined): string {
  const months = [
    'janeiro','fevereiro','março','abril','maio','junho',
    'julho','agosto','setembro','outubro','novembro','dezembro'
  ];
  const d = dateVal ? new Date(dateVal) : new Date();
  if (isNaN(d.getTime())) return formatDateLong(new Date());
  return `${String(d.getDate()).padStart(2,'0')} de ${months[d.getMonth()]} de ${d.getFullYear()}`;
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

// ═══════════════════════════════════════
// MAIN EXPORT
// ═══════════════════════════════════════
export async function generateBudgetPdf(budget: any, options: PdfGeneratorOptions = {}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const logo = options.companyLogo || options.company?.logo_url || budget.company_logo;
      const requireLogo = options.requireLogo || budget.require_logo;
      if (requireLogo && !logo) {
        throw new Error('Logo da empresa não configurada');
      }

      const co = options.company || {};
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

      const bufs: Buffer[] = [];
      doc.on('data', bufs.push.bind(bufs));
      doc.on('end', () => resolve(Buffer.concat(bufs)));

      let y = MARGIN;

      // ─── TOPO / IMAGEM ILUSTRATIVA ───
      y = drawBanner(doc, y, companyName, logo, budget);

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
      doc.switchToPage(range.start + range.count - 1);
      drawSignature(doc, companyName, co);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ═══════════════════════════════════════
// SECTION TITLE HELPER
// ═══════════════════════════════════════
function sectionTitle(doc: PDFKit.PDFDocument, y: number, text: string): number {
  y = ensureSpace(doc, y, 60);
  doc.font('Helvetica-Bold').fontSize(SECTION).fillColor(C.primary);
  doc.text(text, MARGIN, y);
  return y + 20;
}

// ═══════════════════════════════════════
// TOPO — imagem ilustrativa / marca d'água
// ═══════════════════════════════════════
function drawBanner(
  doc: PDFKit.PDFDocument, y: number,
  companyName: string, logo?: string, budget?: any
): number {
  const bandH = 92;

  // Background band (light gray) spanning content width
  doc.save()
     .roundedRect(MARGIN, y, CW, bandH, 8)
     .fillColor('#F2F5F8')
     .fill()
     .restore();

  const innerX = MARGIN + 20;
  const innerW = CW - 40;
  const cx = MARGIN + CW / 2;

  // Logo / illustrative image — centered top, faded
  let logoH = 0;
  if (logo) {
    try {
      const maxW = 96;
      const maxH = 36;
      doc.save().opacity(0.9).image(logo, cx - maxW / 2, y + 16, {
        fit: [maxW, maxH],
        align: 'center',
        valign: 'center',
      }).restore();
      logoH = 36 + 16;
    } catch {
      // logo load failed — draw placeholder without crashing
    }
  } else {
    // Placeholder: draw a subtle monogram circle
    const d = 30;
    const px = cx - d / 2;
    const py = y + 16;
    doc.save().circle(px + d / 2, py + d / 2, d / 2).fillColor(C.light).fill().restore();
    doc.font('Helvetica-Bold').fontSize(14).fillColor(C.white)
      .text((companyName || 'V').charAt(0).toUpperCase(), px + d / 2, py + 7, {
        width: 0, align: 'center',
      });
    logoH = 16 + 30;
  }

  // Title below logo
  const ty = y + Math.max(logoH + 6, 14);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(C.primary);
  doc.text('ORÇAMENTO DE SERVIÇO', MARGIN, ty, { width: CW, align: 'center' });

  // Date + number line
  const num = formatBudgetNumber(budget?.number, budget?.id);
  const dateTxt = formatDateLong(budget?.created_at);
  doc.font('Helvetica').fontSize(10).fillColor(C.muted);
  doc.text(`Nº ${num}  ·  ${dateTxt}  ·  ${companyName}`, MARGIN, ty + 20, {
    width: CW, align: 'center',
  });

  return y + bandH + 20;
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

  y = ensureSpace(doc, y, 90);

  doc.font('Helvetica-Bold').fontSize(BODY + 1).fillColor(C.primary);
  doc.text('CLIENTE', MARGIN, y);
  y += 20;

  doc.font('Helvetica-Bold').fontSize(12).fillColor(C.text);
  doc.text(budget.client.name || '—', MARGIN, y, { width: CW });

  const clientLines: string[] = [];
  if (budget.client.document || budget.client.cpf_cnpj) {
    clientLines.push(`CPF/CNPJ: ${budget.client.document || budget.client.cpf_cnpj}`);
  }
  if (budget.client.phone) {
    clientLines.push(`Telefone: ${budget.client.phone}`);
  }
  if (clientLines.length > 0) {
    doc.font('Helvetica').fontSize(BODY).fillColor(C.muted);
    doc.text(clientLines.join('   ·   '), MARGIN, y + 18, { width: CW });
  }
  y += 18 + (clientLines.length > 0 ? 20 : 0);

  return y + GAP;
}

function drawScope(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  y = sectionTitle(doc, y, 'ESCOPO');
  const items = budget.items;
  if (!items || !Array.isArray(items) || items.length === 0) {
    doc.font('Helvetica').fontSize(BODY).fillColor(C.muted);
    doc.text('Nenhum item no orçamento.', MARGIN, y, { width: CW });
    return y + 18 + GAP;
  }

  for (const item of items) {
    y = ensureSpace(doc, y, 30);
    const desc = item.description || 'Item sem descrição';
    const qtyPart = item.quantity != null ? ` (${item.quantity} ${item.unit || 'un'})` : '';
    doc.font('Helvetica').fontSize(BODY).fillColor(C.text);
    doc.text(`•  ${desc}${qtyPart}`, MARGIN, y + 2, {
      width: CW - 12,
      lineGap: 3,
    });
    const used = doc.heightOfString(`•  ${desc}${qtyPart}`, {
      width: CW - 12, lineGap: 3,
    });
    y += used + 6;
  }

  return y + GAP;
}

function drawInvestment(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  y = sectionTitle(doc, y, 'INVESTIMENTO TOTAL');

  // Display area with highlighted total
  const boxY = y;
  const boxH = 54;
  doc.save()
     .roundedRect(MARGIN, boxY, CW, boxH, 8)
     .fillColor('#EAF2FB')
     .fill()
     .restore();

  doc.font('Helvetica-Bold').fontSize(BODY).fillColor(C.text);
  doc.text('Valor total do serviço:', MARGIN + 18, boxY + 12, { width: CW - 36 });

  doc.font('Helvetica-Bold').fontSize(TOTAL).fillColor(C.primary);
  doc.text(formatCurrency(budget.total), MARGIN + 18, boxY + 28, { width: CW - 36 });

  return boxY + boxH + GAP;
}

function drawTerms(
  doc: PDFKit.PDFDocument, y: number, budget: any, co: any, validDays: number
): number {
  y = sectionTitle(doc, y, 'CONDIÇÕES COMERCIAIS');
  y = ensureSpace(doc, y, 110);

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
  const colGap = 16;
  const colW = (CW - colGap * (colCount - 1)) / colCount;

  const colData: { title: string; rows: string[] }[] = [
    { title: 'PAGAMENTO', rows: paymentLines },
    { title: 'PRAZO', rows: prazoLines },
    { title: 'GARANTIA', rows: garantia },
  ];

  colData.forEach((col, i) => {
    const x = MARGIN + i * (colW + colGap);
    doc.font('Helvetica-Bold').fontSize(BODY).fillColor(C.primary);
    doc.text(col.title, x, y, { width: colW });

    let cy = y + 16;
    for (const row of col.rows) {
      doc.font('Helvetica').fontSize(BODY).fillColor(C.text);
      doc.text(row, x, cy, { width: colW, lineGap: 2 });
      cy += doc.heightOfString(row, { width: colW, lineGap: 2 }) + 2;
    }
  });

  // bottom rule under the 3-column grid
  const rowsUsed = Math.max(paymentLines.length, prazoLines.length, garantiaLines.length);
  y += 16 + rowsUsed * 18 + 8;
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();

  return y + GAP;
}

function drawObs(doc: PDFKit.PDFDocument, y: number, obs: string): number {
  y = sectionTitle(doc, y, 'OBSERVAÇÕES');

  const obsLines = lines(obs);
  if (obsLines.length === 0) {
    doc.font('Helvetica').fontSize(BODY).fillColor(C.muted);
    doc.text('-  ', MARGIN, y, { width: CW });
    return y + 18 + GAP;
  }

  for (const l of obsLines) {
    y = ensureSpace(doc, y, 24);
    doc.font('Helvetica').fontSize(BODY).fillColor(C.text);
    doc.text(`-  ${l}`, MARGIN, y + 2, { width: CW - 12, lineGap: 2 });
    y += doc.heightOfString(`-  ${l}`, { width: CW - 12, lineGap: 2 }) + 4;
  }

  return y + GAP;
}

// ═══════════════════════════════════════
// ASSINATURA E CONTATO (footer — last page only)
// ═══════════════════════════════════════
function drawSignature(doc: PDFKit.PDFDocument, companyName: string, co: any): void {
  const y = PH - MARGIN - 96;
  const halfW = CW / 2;

  // thin rule above signature
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();

  const ownerName = co.owner_name || '';
  const ownerRole = co.owner_role || '';

  // Photographic-signature style line (dashed) + stroke
  const sigY = y + 6;

  // Left: signature block (dashed line + name/role)
  doc.font('Helvetica').fontSize(10).fillColor(C.light);
  doc.text('Assinatura do responsável', MARGIN, sigY, { width: halfW - 20 });

  const dashY = sigY + 14;
  let dx = MARGIN;
  while (dx < MARGIN + halfW - 20) {
    doc.moveTo(dx, dashY).lineTo(dx + 12, dashY).lineWidth(LINE_W).stroke(C.muted);
    dx += 18;
  }

  if (ownerName) {
    doc.font('Helvetica-Bold').fontSize(10).fillColor(C.text);
    doc.text(ownerName, MARGIN, dashY + 6, { width: halfW - 20 });
  }
  if (ownerRole || companyName) {
    doc.font('Helvetica').fontSize(9).fillColor(C.muted);
    doc.text([ownerRole, companyName].filter(Boolean).join(' · '), MARGIN, dashY + 18, {
      width: halfW - 20,
    });
  }

  // Right: contact block
  const cx = MARGIN + halfW + 20;
  const cw = halfW - 20;
  doc.font('Helvetica-Bold').fontSize(10).fillColor(C.primary);
  doc.text('CONTATO', cx, sigY, { width: cw });

  const contactParts: string[] = [];
  if (co.phone) contactParts.push(co.phone);
  if (co.email) contactParts.push(co.email);
  if (co.instagram) contactParts.push(`@${co.instagram.replace(/^@/, '')}`);
  if (contactParts.length === 0) contactParts.push(companyName);

  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  doc.text(contactParts.join('\n'), cx, sigY + 16, {
    width: cw, lineGap: 2,
  });

  if (co.address) {
    doc.font('Helvetica').fontSize(9).fillColor(C.muted);
    doc.text(co.address, cx, sigY + 16 + contactParts.length * 12 + 4, {
      width: cw, lineGap: 2,
    });
  }

  const footY = PH - MARGIN - 24;
  doc.font('Helvetica').fontSize(8).fillColor(C.light);
  doc.text('Documento gerado eletronicamente pelo Sistema Vidraçaria.', MARGIN, footY, {
    width: CW, align: 'center',
  });
}
