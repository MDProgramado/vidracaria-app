import ExcelJS from 'exceljs';

// ═══════════════════════════════════════
// STYLE CONSTANTS
// ═══════════════════════════════════════
const DARK_BLUE = '1E3A5F';
const ALT_GRAY  = 'F8FAFC';
const RED_TEXT  = 'DC2626';
const GREEN_TEXT= '059669';
const WHITE     = 'FFFFFF';

function periodLabel(period: string): string {
  switch (period) {
    case 'this_month': return 'ESTE MÊS';
    case 'last_month': return 'MÊS PASSADO';
    default:           return 'TODOS OS PERÍODOS';
  }
}

function formatBudgetNum(num: number | string | null, id: string): string {
  if (num !== null && num !== undefined && num !== '') {
    const p = parseInt(String(num), 10);
    if (!isNaN(p)) return `#${String(p).padStart(4, '0')}`;
  }
  return `#${id.substring(0, 6)}`;
}

function statusLabel(s: string): string {
  switch (s) {
    case 'VENCIDO':             return 'Vencido';
    case 'PAGO':                return 'Quitado';
    case 'A_VENCER':            return 'A Vencer';
    case 'AGUARDANDO_COBRANCA': return 'Aguardando';
    default:                    return s;
  }
}

const thinBorder: Partial<ExcelJS.Borders> = {
  top:    { style: 'thin', color: { argb: 'FFE5E7EB' } },
  bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
  left:   { style: 'thin', color: { argb: 'FFE5E7EB' } },
  right:  { style: 'thin', color: { argb: 'FFE5E7EB' } },
};

const currencyFormat = 'R$ #,##0.00';

export interface ExcelReportFilters {
  period: string;
  status: string;
}

export async function generateFinanceExcel(
  receivables: any[],
  filters: ExcelReportFilters
): Promise<Buffer> {
  const workbook  = new ExcelJS.Workbook();
  workbook.creator  = 'Vidraçaria System';
  workbook.created  = new Date();
  workbook.modified = new Date();

  const sheet = workbook.addWorksheet('Contas a Receber', {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
    properties: { tabColor: { argb: 'FF1E3A5F' } },
  });

  // ── Column definitions ────────────────────────────────────────────────────
  sheet.columns = [
    { key: 'os',      width: 12  },
    { key: 'client',  width: 32  },
    { key: 'phone',   width: 18  },
    { key: 'total',   width: 18  },
    { key: 'paid',    width: 18  },
    { key: 'balance', width: 18  },
    { key: 'due',     width: 16  },
    { key: 'status',  width: 16  },
  ];

  // ── Row 1: Big title (merged) ─────────────────────────────────────────────
  const titleRow = sheet.addRow([
    `RELATÓRIO FINANCEIRO — ${periodLabel(filters.period)}`,
    '', '', '', '', '', '', ''
  ]);
  sheet.mergeCells(`A${titleRow.number}:H${titleRow.number}`);
  titleRow.height = 30;
  titleRow.getCell(1).style = {
    font:      { name: 'Calibri', size: 14, bold: true, color: { argb: `FF${DARK_BLUE}` } },
    alignment: { vertical: 'middle', horizontal: 'left' },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4F8' } },
  };

  // ── Row 2: Generation date ────────────────────────────────────────────────
  const dateRow = sheet.addRow([
    `Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
    '', '', '', '', '', '', ''
  ]);
  sheet.mergeCells(`A${dateRow.number}:H${dateRow.number}`);
  dateRow.height = 18;
  dateRow.getCell(1).style = {
    font:      { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF6B7280' } },
    alignment: { vertical: 'middle', horizontal: 'left' },
  };

  // ── Row 3: spacer ─────────────────────────────────────────────────────────
  sheet.addRow([]);

  // ── Row 4: Table headers ──────────────────────────────────────────────────
  const hdrRow = sheet.addRow([
    'OS', 'CLIENTE', 'TELEFONE', 'VALOR TOTAL', 'ENTRADA', 'SALDO DEVEDOR', 'VENCIMENTO', 'STATUS'
  ]);
  hdrRow.height = 22;
  hdrRow.eachCell(cell => {
    cell.style = {
      font:      { name: 'Calibri', size: 10, bold: true, color: { argb: `FF${WHITE}` } },
      fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${DARK_BLUE}` } },
      alignment: { vertical: 'middle', horizontal: 'center', wrapText: false },
      border:    thinBorder,
    };
  });

  // ── Data rows ─────────────────────────────────────────────────────────────
  let totalSum   = 0;
  let paidSum    = 0;
  let balanceSum = 0;

  receivables.forEach((r, idx) => {
    const isAlt    = idx % 2 === 1;
    const total    = Number(r.total_price || r.total   || 0);
    const paid     = Number(r.total_paid  || 0);
    const balance  = Number(r.balance     || 0);
    const dueDate  = r.due_date ? new Date(r.due_date) : null;

    totalSum   += total;
    paidSum    += paid;
    balanceSum += balance;

    const dataRow = sheet.addRow([
      formatBudgetNum(r.order_number, r.id),
      r.client_name || '',
      r.client_phone || '',
      total,
      paid,
      balance,
      dueDate,
      statusLabel(r.payment_status || ''),
    ]);
    dataRow.height = 18;

    // Determine text color by payment status
    let fontColor: string;
    if (r.payment_status === 'VENCIDO') fontColor = `FF${RED_TEXT}`;
    else if (r.payment_status === 'PAGO') fontColor = `FF${GREEN_TEXT}`;
    else fontColor = 'FF1A1A1A';

    const bgColor = isAlt ? `FF${ALT_GRAY}` : 'FFFFFFFF';

    dataRow.eachCell((cell, colNum) => {
      const isCurrency = colNum >= 4 && colNum <= 6;
      const isDate     = colNum === 7;

      cell.style = {
        font:      { name: 'Calibri', size: 10, color: { argb: fontColor } },
        fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } },
        alignment: {
          vertical:   'middle',
          horizontal: isCurrency ? 'right' : (colNum === 1 || colNum === 2 ? 'left' : 'center'),
        },
        border:    thinBorder,
        numFmt:    isCurrency ? currencyFormat : (isDate ? 'DD/MM/YYYY' : '@'),
      };
    });
  });

  // ── Empty state ───────────────────────────────────────────────────────────
  if (receivables.length === 0) {
    const emptyRow = sheet.addRow(['Nenhum registro encontrado.', '', '', '', '', '', '', '']);
    sheet.mergeCells(`A${emptyRow.number}:H${emptyRow.number}`);
    emptyRow.getCell(1).style = {
      font:      { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF9CA3AF' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
    };
  }

  // ── Totals row ────────────────────────────────────────────────────────────
  const totalRow = sheet.addRow([
    'TOTAIS CONSOLIDADOS', '', '', totalSum, paidSum, balanceSum, '', ''
  ]);
  sheet.mergeCells(`A${totalRow.number}:C${totalRow.number}`);
  totalRow.height = 22;
  totalRow.eachCell((cell, colNum) => {
    const isCurrency = colNum >= 4 && colNum <= 6;
    cell.style = {
      font:      { name: 'Calibri', size: 11, bold: true, color: { argb: `FF${DARK_BLUE}` } },
      fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } },
      alignment: { vertical: 'middle', horizontal: isCurrency ? 'right' : 'left' },
      border:    {
        top:    { style: 'medium', color: { argb: `FF${DARK_BLUE}` } },
        bottom: { style: 'medium', color: { argb: `FF${DARK_BLUE}` } },
        left:   thinBorder.left,
        right:  thinBorder.right,
      },
      numFmt: isCurrency ? currencyFormat : '@',
    };
  });

  // ── Auto-width for columns ────────────────────────────────────────────────
  sheet.columns.forEach(col => {
    if (!col.key) return;
    let maxLen = (col.header ? String(col.header).length : 0);
    col.eachCell?.({ includeEmpty: false }, cell => {
      const val = cell.value;
      if (val !== null && val !== undefined) {
        const len = String(val).length;
        if (len > maxLen) maxLen = len;
      }
    });
    col.width = Math.min(Math.max(maxLen + 4, 10), 45);
  });

  // ── Freeze panes on header row ────────────────────────────────────────────
  sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 4 }];

  // ── Export to buffer ──────────────────────────────────────────────────────
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
