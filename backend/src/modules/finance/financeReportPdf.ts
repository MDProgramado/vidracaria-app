import { storage } from '../../shared/storage';
import PDFDocument from 'pdfkit';
import { formatCurrency, formatDate } from '../../shared/formatters';

// ═══════════════════════════════════════
// DESIGN TOKENS — consistent with pdfGenerator.ts
// ═══════════════════════════════════════
const C = {
  text:    '#1A1A1A',
  muted:   '#6B7280',
  line:    '#E5E7EB',
  accent:  '#374151',
  white:   '#FFFFFF',
  header:  '#1E3A5F',  // dark blue for header bg
  rowAlt:  '#F8FAFC',  // alternating row
  red:     '#DC2626',
  green:   '#059669',
};

const MM     = 2.8346;
const MARGIN = Math.round(15 * MM);
const PW     = 595.28;
const PH     = 841.89;
const CW     = PW - MARGIN * 2;
const LINE_W = 0.5;
const GAP    = 14;

// Table columns (from left margin inside content area)
const COL = {
  os:      0,
  client:  55,
  total:   215,
  entrada: 275,
  saldo:   335,
  venc:    395,
  status:  460,
};

export interface FinanceReportData {
  receivables: any[];
  summary: {
    total_open: number;
    total_overdue: number;
    total_received: number;
  };
  filters: {
    period: string;
    status: string;
  };
  company?: {
    name?: string;
    cnpj?: string;
    phone?: string;
    email?: string;
    address?: string;
    logo_url?: string;
  };
}

function periodLabel(period: string): string {
  switch (period) {
    case 'this_month': return 'Este Mês';
    case 'last_month': return 'Mês Passado';
    default:           return 'Todos os Períodos';
  }
}

function statusLabel(s: string): string {
  switch (s) {
    case 'VENCIDO':           return 'Vencido';
    case 'PAGO':              return 'Quitado';
    case 'A_VENCER':          return 'A Vencer';
    case 'AGUARDANDO_COBRANCA': return 'Aguardando';
    default:                  return s;
  }
}

function formatBudgetNum(num: number | string | null, id: string): string {
  if (num !== null && num !== undefined && num !== '') {
    const p = parseInt(String(num), 10);
    if (!isNaN(p)) return `#${String(p).padStart(4, '0')}`;
  }
  return `#${id.substring(0, 6)}`;
}

// Thin horizontal rule
function rule(doc: PDFKit.PDFDocument, y: number): number {
  y += GAP * 0.4;
  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();
  return y + GAP * 0.4;
}

function ensureSpace(doc: PDFKit.PDFDocument, y: number, needed: number): number {
  if (y + needed > PH - MARGIN - 30) {
    doc.addPage();
    return MARGIN;
  }
  return y;
}

// ─── HEADER ───────────────────────────────────────────────────────────────────
function drawHeader(doc: PDFKit.PDFDocument, y: number, filters: any, company: any, logo?: Buffer): number {
  const logoMaxW = Math.round(40 * MM);
  const logoMaxH = Math.round(15 * MM);
  let textX = MARGIN;

  if (logo) {
    try {
      doc.image(logo, MARGIN, y, { fit: [logoMaxW, logoMaxH] });
      textX = MARGIN + logoMaxW + 12;
    } catch { /* ignore */ }
  }

  const companyName = company?.name || 'Vidraçaria System';

  doc.font('Helvetica-Bold').fontSize(14).fillColor(C.text);
  doc.text(companyName, textX, y + 2, { width: CW - (textX - MARGIN), align: 'left' });

  const details: string[] = [];
  if (company?.cnpj)    details.push(company.cnpj);
  if (company?.phone)   details.push(company.phone);
  if (company?.email)   details.push(company.email);
  if (company?.address) details.push(company.address);
  if (details.length > 0) {
    doc.font('Helvetica').fontSize(8).fillColor(C.muted);
    doc.text(details.join('  ·  '), textX, y + 20, { width: CW - (textX - MARGIN) });
  }

  y += Math.max(logoMaxH, 34) + 6;

  // Title
  doc.font('Helvetica').fontSize(20).fillColor(C.accent);
  doc.text('RELATÓRIO FINANCEIRO', MARGIN, y);
  y += 26;

  // Period & Generated date
  doc.font('Helvetica').fontSize(9).fillColor(C.muted);
  doc.text(`Período: ${periodLabel(filters.period)}`, MARGIN, y);
  y += 14;
  doc.text(`Gerado em: ${formatDate(new Date())}`, MARGIN, y);
  y += GAP;

  return y;
}

// ─── SUMMARY SECTION ──────────────────────────────────────────────────────────
function drawSummary(doc: PDFKit.PDFDocument, y: number, summary: FinanceReportData['summary']): number {
  y = ensureSpace(doc, y, 70);

  doc.font('Helvetica-Bold').fontSize(9).fillColor(C.muted);
  doc.text('RESUMO', MARGIN, y);
  y += 14;

  const boxW = (CW - 16) / 3;
  const bx = [MARGIN, MARGIN + boxW + 8, MARGIN + (boxW + 8) * 2];

  const boxes = [
    { label: 'Total em Aberto',    value: summary.total_open,     color: '#2563EB' },
    { label: 'Total Vencido',      value: summary.total_overdue,  color: C.red     },
    { label: 'Recebido no Período',value: summary.total_received, color: C.green   },
  ];

  const bh = 38;
  boxes.forEach((b, i) => {
    // box bg
    doc.save()
       .rect(bx[i], y, boxW, bh)
       .fillColor('#F9FAFB')
       .fill()
       .rect(bx[i], y, boxW, bh)
       .lineWidth(0.5)
       .stroke(C.line)
       .restore();

    doc.font('Helvetica').fontSize(7).fillColor(C.muted);
    doc.text(b.label.toUpperCase(), bx[i] + 8, y + 6, { width: boxW - 16 });

    doc.font('Helvetica-Bold').fontSize(11).fillColor(b.color);
    doc.text(formatCurrency(b.value), bx[i] + 8, y + 18, { width: boxW - 16 });
  });

  return y + bh + GAP;
}

// ─── TABLE ────────────────────────────────────────────────────────────────────
function drawTableHeader(doc: PDFKit.PDFDocument, y: number): number {
  const rowH = 18;

  // Header bg
  doc.save()
     .rect(MARGIN, y, CW, rowH)
     .fillColor(C.header)
     .fill()
     .restore();

  doc.font('Helvetica-Bold').fontSize(7).fillColor(C.white);
  const hdr = [
    { label: 'OS',        x: COL.os      },
    { label: 'CLIENTE',   x: COL.client  },
    { label: 'TOTAL',     x: COL.total   },
    { label: 'ENTRADA',   x: COL.entrada },
    { label: 'SALDO',     x: COL.saldo   },
    { label: 'VENCIMENTO',x: COL.venc    },
    { label: 'STATUS',    x: COL.status  },
  ];
  hdr.forEach(h => {
    doc.text(h.label, MARGIN + h.x + 3, y + 5, { width: 60 });
  });

  return y + rowH;
}

function drawTableRow(doc: PDFKit.PDFDocument, y: number, r: any, isAlt: boolean): number {
  const rowH = 15;

  // Row bg
  if (isAlt) {
    doc.save()
       .rect(MARGIN, y, CW, rowH)
       .fillColor(C.rowAlt)
       .fill()
       .restore();
  }

  // Text color by payment status
  let textColor = C.text;
  if (r.payment_status === 'VENCIDO') textColor = C.red;
  else if (r.payment_status === 'PAGO') textColor = C.green;

  const osNum    = formatBudgetNum(r.order_number, r.id);
  const client   = (r.client_name || '').substring(0, 22);
  const total    = formatCurrency(r.total_price || r.total || 0);
  const entrada  = formatCurrency(r.total_paid || 0);
  const saldo    = formatCurrency(r.balance || 0);
  const venc     = r.due_date ? formatDate(r.due_date) : '—';
  const status   = statusLabel(r.payment_status || '');

  const cols = [
    { label: osNum,   x: COL.os,      w: 52  },
    { label: client,  x: COL.client,  w: 117 },
    { label: total,   x: COL.total,   w: 57  },
    { label: entrada, x: COL.entrada, w: 57  },
    { label: saldo,   x: COL.saldo,   w: 57  },
    { label: venc,    x: COL.venc,    w: 63  },
    { label: status,  x: COL.status,  w: 50  },
  ];

  doc.font('Helvetica').fontSize(7.5).fillColor(textColor);
  cols.forEach(c => {
    doc.text(c.label, MARGIN + c.x + 3, y + 4, { width: c.w, lineBreak: false });
  });

  // Bottom thin line
  doc.save()
     .moveTo(MARGIN, y + rowH)
     .lineTo(MARGIN + CW, y + rowH)
     .lineWidth(0.25)
     .stroke(C.line)
     .restore();

  return y + rowH;
}

function drawTotalsRow(doc: PDFKit.PDFDocument, y: number, totals: { total: number, paid: number, balance: number }): number {
  const rowH = 18;

  doc.save()
     .rect(MARGIN, y, CW, rowH)
     .fillColor('#EFF6FF')
     .fill()
     .rect(MARGIN, y, CW, rowH)
     .lineWidth(0.5)
     .stroke('#BFDBFE')
     .restore();

  doc.font('Helvetica-Bold').fontSize(8).fillColor(C.header);
  doc.text('TOTAIS CONSOLIDADOS', MARGIN + COL.os + 3, y + 5, { width: 130 });
  doc.text(formatCurrency(totals.total),   MARGIN + COL.total + 3,   y + 5, { width: 57 });
  doc.text(formatCurrency(totals.paid),    MARGIN + COL.entrada + 3, y + 5, { width: 57 });
  doc.text(formatCurrency(totals.balance), MARGIN + COL.saldo + 3,   y + 5, { width: 57 });

  return y + rowH;
}

// ─── FOOTER ───────────────────────────────────────────────────────────────────
function drawFooter(doc: PDFKit.PDFDocument, company: any, generatedAt: Date): void {
  const y = PH - MARGIN - 24;
  const companyName = company?.name || 'Vidraçaria System';

  doc.save()
     .moveTo(MARGIN, y)
     .lineTo(MARGIN + CW, y)
     .lineWidth(LINE_W)
     .stroke(C.line)
     .restore();

  const ty = y + 8;
  doc.font('Helvetica').fontSize(8).fillColor(C.muted);

  const leftText = `Gerado em ${generatedAt.toLocaleDateString('pt-BR')} às ${generatedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  doc.text(leftText, MARGIN, ty);

  const rightParts = [companyName];
  if (company?.phone) rightParts.push(company.phone);
  doc.text(rightParts.join('  ·  '), MARGIN, ty + 12, { width: CW });
}

// ═══════════════════════════════════════
// MAIN EXPORT
// ═══════════════════════════════════════
export async function generateFinanceReportPdf(data: FinanceReportData): Promise<Buffer> {
  // O logo vem só do storage, da empresa do contexto. O logo_url é texto livre:
  // passado direto ao pdfkit, seria lido do disco e podia ser de outra empresa.
  const arquivoDoLogo = data.company?.logo_url ? await storage.getFile(data.company.logo_url).catch(() => null) : null;
  return new Promise((resolve, reject) => {
    try {
      const co      = data.company || {};
      const logo    = arquivoDoLogo?.buffer;
      const genAt   = new Date();

      const doc = new PDFDocument({
        size:    'A4',
        margins: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        bufferPages: true,
        info: {
          Title:   'Relatório Financeiro',
          Author:  co.name || 'Vidraçaria System',
          Subject: 'Relatório Financeiro Contas a Receber',
          Creator: 'Vidraçaria System',
        },
      });

      const bufs: Buffer[] = [];
      doc.on('data', bufs.push.bind(bufs));
      doc.on('end', () => resolve(Buffer.concat(bufs)));

      let y = MARGIN;

      // Header
      y = drawHeader(doc, y, data.filters, co, logo);
      y = rule(doc, y);

      // Summary
      doc.font('Helvetica-Bold').fontSize(9).fillColor(C.muted);
      doc.text('1. RESUMO FINANCEIRO', MARGIN, y);
      y += 14;
      y = drawSummary(doc, y, data.summary);
      y = rule(doc, y);

      // Table
      doc.font('Helvetica-Bold').fontSize(9).fillColor(C.muted);
      doc.text('2. CONTAS A RECEBER', MARGIN, y);
      y += 14;

      y = ensureSpace(doc, y, 60);
      y = drawTableHeader(doc, y);

      let totalSum   = 0;
      let paidSum    = 0;
      let balanceSum = 0;

      data.receivables.forEach((r, idx) => {
        y = ensureSpace(doc, y, 20);
        // Re-draw header on new page
        if (y === MARGIN) {
          y = drawTableHeader(doc, y);
        }
        y = drawTableRow(doc, y, r, idx % 2 === 1);
        totalSum   += Number(r.total_price || r.total || 0);
        paidSum    += Number(r.total_paid || 0);
        balanceSum += Number(r.balance || 0);
      });

      if (data.receivables.length === 0) {
        doc.font('Helvetica').fontSize(9).fillColor(C.muted);
        doc.text('Nenhum registro encontrado para os filtros selecionados.', MARGIN, y + 8);
        y += 24;
      }

      // Totals row
      y = ensureSpace(doc, y, 30);
      y = drawTotalsRow(doc, y, { total: totalSum, paid: paidSum, balance: balanceSum });

      // Footer on all pages
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(range.start + i);
        drawFooter(doc, co, genAt);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
