import PDFDocument from 'pdfkit';
import { formatCurrency, formatDate, formatBudgetNumber } from '../../shared/formatters';

// ═══════════════════════════════════════
// DESIGN TOKENS — Minimalist / High-end
// ═══════════════════════════════════════
const C = {
  text:      '#1A1A1A',  // Almost black — primary text
  muted:     '#6B7280',  // Gray — secondary text
  line:      '#E5E7EB',  // Thin rule color
  accent:    '#374151',  // Subtle dark gray for emphasis
  white:     '#FFFFFF',
};

// A4 in points (595.28 × 841.89)
const MM = 2.8346;              // 1mm in points
const MARGIN = Math.round(15 * MM);   // 15mm ≈ 42pt
const PW = 595.28;              // Page width
const PH = 841.89;              // Page height
const CW = PW - MARGIN * 2;    // Content width ≈ 510pt

// Compact row heights to fit 20 items on 1 page
const ROW_H   = 16;  // Item row
const GAP     = 14;  // Section gap
const LINE_W  = 0.5; // Thin rule width

// Table column offsets (from left margin)
const COL_QTY   = CW - 160;  // Quantity column
const COL_TOTAL = CW - 80;   // Total column (80pt wide = room for R$ 99.999,00)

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
  };
}

// ═══════════════════════════════════════
// VALIDITY DATE HELPER
// ═══════════════════════════════════════
function validityDate(createdAt: string | Date | undefined, days: number): string {
  const base = createdAt ? new Date(createdAt) : new Date();
  if (isNaN(base.getTime())) return formatDate(new Date());
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

// Format date as "06 de agosto de 2026"
function formatDateLong(dateVal: string | Date | null | undefined): string {
  const months = [
    'janeiro','fevereiro','março','abril','maio','junho',
    'julho','agosto','setembro','outubro','novembro','dezembro'
  ];
  const d = dateVal ? new Date(dateVal) : new Date();
  if (isNaN(d.getTime())) return formatDateLong(new Date());
  return `${String(d.getDate()).padStart(2,'0')} de ${months[d.getMonth()]} de ${d.getFullYear()}`;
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
      const validDays = budget.validity_days || 7;

      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        bufferPages: true,
        info: {
          Title: `Orçamento ${formatBudgetNumber(budget.number, budget.id)}`,
          Author: companyName,
          Subject: 'Orçamento comercial',
          Creator: 'Vidraçaria System',
        },
      });

      const bufs: Buffer[] = [];
      doc.on('data', bufs.push.bind(bufs));
      doc.on('end', () => resolve(Buffer.concat(bufs)));

      let y = MARGIN;

      // ─── HEADER ──────────────────────────
      y = drawHeader(doc, y, companyName, co, logo);

      // ─── THIN RULE ───────────────────────
      y = rule(doc, y);

      // ─── BUDGET META ─────────────────────
      y = drawMeta(doc, y, budget, validDays);

      // ─── CLIENT ──────────────────────────
      y = drawClient(doc, y, budget);

      // ─── THIN RULE ───────────────────────
      y = rule(doc, y);

      // ─── ITEMS TABLE ─────────────────────
      y = drawTable(doc, y, budget);

      // ─── TOTALS ──────────────────────────
      y = drawTotals(doc, y, budget);

      // ─── PAYMENT ─────────────────────────
      y = drawPayment(doc, y, budget, validDays);

      // ─── OBSERVATIONS ────────────────────
      if (budget.obs) {
        y = drawObs(doc, y, budget.obs);
      }

      // ─── FOOTER (last page only) ─────────
      const range = doc.bufferedPageRange();
      doc.switchToPage(range.start + range.count - 1);
      drawFooter(doc, companyName, co);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ═══════════════════════════════════════
// DRAWING FUNCTIONS
// ═══════════════════════════════════════

/** Thin horizontal rule. Returns new y. */
function rule(doc: PDFKit.PDFDocument, y: number): number {
  y += GAP * 0.5;
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();
  return y + GAP * 0.5;
}

/** Ensure y has room; if not, add page and return new y. */
function ensureSpace(doc: PDFKit.PDFDocument, y: number, needed: number): number {
  if (y + needed > PH - MARGIN - 30) {
    doc.addPage();
    return MARGIN;
  }
  return y;
}

// ─── HEADER ───────────────────────────

function drawHeader(
  doc: PDFKit.PDFDocument, y: number,
  companyName: string, co: any, logo?: string
): number {
  const logoMaxW = Math.round(40 * MM); // 40mm
  const logoMaxH = Math.round(15 * MM); // 15mm
  let textX = MARGIN;

  // Logo (small, discrete)
  if (logo) {
    try {
      doc.image(logo, MARGIN, y, {
        fit: [logoMaxW, logoMaxH],
      });
      textX = MARGIN + logoMaxW + 12;
    } catch {
      // Logo load failed — just show text
    }
  }

  // Company name
  doc.font('Helvetica-Bold').fontSize(14).fillColor(C.text);
  doc.text(companyName, textX, y + 2, { width: CW - (textX - MARGIN), align: 'left' });

  // Company details line
  const details: string[] = [];
  if (co.cnpj) details.push(co.cnpj);
  if (co.phone) details.push(co.phone);
  if (co.email) details.push(co.email);
  if (co.address) details.push(co.address);

  if (details.length > 0) {
    doc.font('Helvetica').fontSize(8).fillColor(C.muted);
    doc.text(details.join('  ·  '), textX, y + 20, { width: CW - (textX - MARGIN) });
  }

  return y + Math.max(logoMaxH, 34) + 4;
}

// ─── BUDGET META ──────────────────────

function drawMeta(doc: PDFKit.PDFDocument, y: number, budget: any, validDays: number): number {
  y += 2;

  // "ORÇAMENTO" — large, light weight
  doc.font('Helvetica').fontSize(22).fillColor(C.accent);
  doc.text('ORÇAMENTO', MARGIN, y);
  y += 26;

  // Number
  const budgetNum = formatBudgetNumber(budget.number, budget.id);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(C.text);
  doc.text(`Nº ${budgetNum}`, MARGIN, y);
  y += 18;

  // Date (long format)
  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  doc.text(formatDateLong(budget.created_at), MARGIN, y);
  y += 14;

  // Validity
  doc.text(`Validade: ${validDays} dias (até ${validityDate(budget.created_at, validDays)})`, MARGIN, y);
  y += GAP;

  return y;
}

// ─── CLIENT ───────────────────────────

function drawClient(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  if (!budget.client) return y;

  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  doc.text('Cliente:', MARGIN, y);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(C.text);
  doc.text(budget.client.name || '—', MARGIN + 48, y);
  y += 14;

  if (budget.client.phone) {
    doc.font('Helvetica').fontSize(9).fillColor(C.muted);
    doc.text('Telefone:', MARGIN, y);
    doc.font('Helvetica').fillColor(C.text);
    doc.text(budget.client.phone, MARGIN + 48, y);
    y += 14;
  }

  if (budget.client.document || budget.client.cpf_cnpj) {
    doc.font('Helvetica').fontSize(9).fillColor(C.muted);
    doc.text('Documento:', MARGIN, y);
    doc.font('Helvetica').fillColor(C.text);
    doc.text(budget.client.document || budget.client.cpf_cnpj, MARGIN + 60, y);
    y += 14;
  }

  return y;
}

// ─── ITEMS TABLE ──────────────────────

function drawTable(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  const items = budget.items;
  if (!items || !Array.isArray(items) || items.length === 0) {
    doc.font('Helvetica').fontSize(9).fillColor(C.muted);
    doc.text('Nenhum item.', MARGIN, y);
    return y + ROW_H;
  }

  // Table header
  doc.font('Helvetica-Bold').fontSize(8).fillColor(C.muted);
  doc.text('DESCRIÇÃO', MARGIN, y);
  doc.text('QTD', MARGIN + COL_QTY, y, { width: COL_TOTAL - COL_QTY - 4, align: 'right' });
  doc.text('TOTAL', MARGIN + COL_TOTAL, y, { width: CW - COL_TOTAL, align: 'right' });
  y += 12;

  // Header underline
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();
  y += 6;

  // Rows
  for (const item of items) {
    y = ensureSpace(doc, y, ROW_H + 20);

    const desc = item.description || '';
    const qty = `${item.quantity} ${item.unit || 'un'}`;
    const total = formatCurrency(item.total_price);

    doc.font('Helvetica').fontSize(9).fillColor(C.text);
    doc.text(desc, MARGIN, y, { width: COL_QTY - 8 });

    doc.font('Helvetica').fontSize(9).fillColor(C.muted);
    doc.text(qty, MARGIN + COL_QTY, y, { width: COL_TOTAL - COL_QTY - 4, align: 'right' });

    doc.font('Courier').fontSize(9).fillColor(C.text);
    doc.text(total, MARGIN + COL_TOTAL, y, { width: CW - COL_TOTAL, align: 'right' });

    y += ROW_H;
  }

  // Bottom rule
  y += 2;
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();
  y += GAP * 0.6;

  return y;
}

// ─── TOTALS ───────────────────────────

function drawTotals(doc: PDFKit.PDFDocument, y: number, budget: any): number {
  y = ensureSpace(doc, y, 70);

  const labelX = MARGIN + CW - 220;
  const valueX = MARGIN + CW - 110;
  const valueW = 110;

  // Subtotal
  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  doc.text('SUBTOTAL', labelX, y, { width: 100, align: 'right' });
  doc.font('Courier').fontSize(9).fillColor(C.text);
  doc.text(formatCurrency(budget.subtotal), valueX, y, { width: valueW, align: 'right' });
  y += 16;

  // Discount
  if (budget.discount_value && Number(budget.discount_value) > 0) {
    doc.font('Helvetica').fontSize(9).fillColor(C.muted);
    doc.text('DESCONTO', labelX, y, { width: 100, align: 'right' });
    doc.font('Courier').fontSize(9).fillColor(C.muted);
    const discText = budget.discount_type === 'PERCENT'
      ? `- ${budget.discount_value}%`
      : `- ${formatCurrency(budget.discount_value)}`;
    doc.text(discText, valueX, y, { width: valueW, align: 'right' });
    y += 16;
  }

  // Double thin line before TOTAL
  doc.save()
     .moveTo(labelX, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .moveTo(labelX, y + 2.5)
     .lineTo(MARGIN + CW, y + 2.5)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();
  y += 10;

  // TOTAL — larger, bold
  doc.font('Helvetica-Bold').fontSize(12).fillColor(C.text);
  doc.text('TOTAL', labelX, y, { width: 100, align: 'right' });
  doc.font('Courier-Bold').fontSize(12).fillColor(C.text);
  doc.text(formatCurrency(budget.total), valueX, y, { width: valueW, align: 'right' });
  y += GAP + 6;

  return y;
}

// ─── PAYMENT ──────────────────────────

function drawPayment(doc: PDFKit.PDFDocument, y: number, budget: any, validDays: number): number {
  y = ensureSpace(doc, y, 60);

  const total = Number(budget.total || 0);
  const half = total / 2;

  doc.font('Helvetica').fontSize(9).fillColor(C.muted);

  const cond = budget.payment_condition;
  if (!cond || cond === '50/50' || cond === 'A combinar') {
    doc.text(`50% entrada: ${formatCurrency(half)}`, MARGIN, y);
    y += 14;
    doc.text(`50% na instalação: ${formatCurrency(half)}`, MARGIN, y);
    y += 14;
  } else {
    doc.text(`Condição: ${cond}`, MARGIN, y);
    y += 14;
  }

  doc.text(`Prazo: ${validDays} dias úteis após aprovação`, MARGIN, y);
  y += GAP;

  return y;
}

// ─── OBSERVATIONS ─────────────────────

function drawObs(doc: PDFKit.PDFDocument, y: number, obs: string): number {
  y = ensureSpace(doc, y, 40);

  // Thin rule before obs
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();
  y += GAP * 0.6;

  doc.font('Helvetica').fontSize(8).fillColor(C.muted);
  doc.text('Observações:', MARGIN, y);
  y += 12;
  doc.text(obs, MARGIN, y, { width: CW });
  y += GAP;

  return y;
}

// ─── FOOTER (last page only) ──────────

function drawFooter(doc: PDFKit.PDFDocument, companyName: string, co: any) {
  const y = PH - MARGIN - 24;

  // Thin rule
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();

  const ty = y + 8;
  doc.font('Helvetica').fontSize(8).fillColor(C.muted);
  doc.text('Agradecemos a preferência.', MARGIN, ty);

  const footerParts: string[] = [companyName];
  if (co.phone) footerParts.push(co.phone);
  if (co.email) footerParts.push(co.email);
  doc.text(footerParts.join('  ·  '), MARGIN, ty + 12, { width: CW });
}
