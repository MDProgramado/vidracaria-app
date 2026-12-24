import ExcelJS from 'exceljs';

const DARK_BLUE  = '1E3A5F';
const WHITE      = 'FFFFFF';
const ALT_GRAY   = 'F8FAFC';

// Status colors
const RED_BG     = 'FEE2E2';
const RED_TEXT   = '991B1B';

const GREEN_BG   = 'D1FAE5';
const GREEN_TEXT = '065F46';

const AMBER_BG   = 'FEF3C7';
const AMBER_TEXT = '92400E';

const BLUE_BG    = 'E0E7FF';
const BLUE_TEXT  = '1E40AF';

const thinBorder: Partial<ExcelJS.Borders> = {
  top:    { style: 'thin', color: { argb: 'FFE5E7EB' } },
  bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
  left:   { style: 'thin', color: { argb: 'FFE5E7EB' } },
  right:  { style: 'thin', color: { argb: 'FFE5E7EB' } },
};

const currencyFormat = 'R$ #,##0.00';

export async function generatePricingExcel(
  items: any[],
  summary: any,
  periodLabel: string
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Vidraçaria System';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Preços Praticados', {
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0
    },
    properties: { tabColor: { argb: 'FF1E3A5F' } }
  });

  sheet.columns = [
    { key: 'code',     width: 14 },
    { key: 'name',     width: 32 },
    { key: 'category', width: 16 },
    { key: 'budgets',  width: 20 },
    { key: 'min',      width: 18 },
    { key: 'avg',      width: 18 },
    { key: 'max',      width: 18 },
    { key: 'table',    width: 18 },
    { key: 'variance', width: 16 },
    { key: 'status',   width: 26 },
  ];

  // 1. TÍTULO PRINCIPAL
  const titleRow = sheet.addRow(['PAINEL DE PREÇOS PRATICADOS (HISTÓRICO REAL)', '', '', '', '', '', '', '', '', '']);
  sheet.mergeCells(`A${titleRow.number}:J${titleRow.number}`);
  titleRow.height = 32;
  titleRow.getCell(1).style = {
    font:      { name: 'Calibri', size: 14, bold: true, color: { argb: `FF${DARK_BLUE}` } },
    alignment: { vertical: 'middle', horizontal: 'left' },
    fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F4F8' } }
  };

  // 2. EMISSÃO & FILTROS
  const dateStr = new Date().toLocaleDateString('pt-BR');
  const timeStr = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const subRow = sheet.addRow([`Emissão: ${dateStr} às ${timeStr} | Período: ${periodLabel} | Total de Produtos: ${items.length}`, '', '', '', '', '', '', '', '', '']);
  sheet.mergeCells(`A${subRow.number}:J${subRow.number}`);
  subRow.height = 18;
  subRow.getCell(1).style = {
    font:      { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF6B7280' } },
    alignment: { vertical: 'middle', horizontal: 'left' }
  };

  sheet.addRow([]); // Spacer

  // 3. CABEÇALHOS DA TABELA
  const hdrRow = sheet.addRow([
    'CÓDIGO', 'PRODUTO / MODELO', 'CATEGORIA', 'ORÇAMENTOS APROVADOS',
    'MENOR VALOR', 'PREÇO MÉDIO REAL', 'MAIOR VALOR', 'PREÇO DE TABELA',
    'VARIAÇÃO (%)', 'STATUS DE MARGEM'
  ]);
  hdrRow.height = 24;
  hdrRow.eachCell(cell => {
    cell.style = {
      font:      { name: 'Calibri', size: 10, bold: true, color: { argb: `FF${WHITE}` } },
      fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${DARK_BLUE}` } },
      alignment: { vertical: 'middle', horizontal: 'center', wrapText: false },
      border:    thinBorder,
    };
  });

  let totalBudgetsCount = 0;
  let sumAvgPrice = 0;
  let sumTablePrice = 0;

  // 4. LINHAS DE DADOS
  items.forEach((item, idx) => {
    const isAlt = idx % 2 === 1;
    const minVal = Number(item.min_price || 0);
    const avgVal = Number(item.avg_price || 0);
    const maxVal = Number(item.max_price || 0);
    const tblVal = Number(item.table_price || 0);
    const varPct = Number(item.variance_pct || 0);
    const count  = Number(item.total_budgets || 0);

    totalBudgetsCount += count;
    sumAvgPrice += avgVal;
    sumTablePrice += tblVal;

    let statusText = '';
    let fgColor = BLUE_BG;
    let textColor = BLUE_TEXT;

    if (item.trend === 'BELOW_TABLE' || varPct <= -10) {
      statusText = `🔴 Abaixo da Tabela (${varPct.toFixed(1)}%)`;
      fgColor = RED_BG;
      textColor = RED_TEXT;
    } else if (item.trend === 'ABOVE_TABLE' || varPct >= 10) {
      statusText = `🟢 Acima da Tabela (+${varPct.toFixed(1)}%)`;
      fgColor = GREEN_BG;
      textColor = GREEN_TEXT;
    } else if (varPct === 0) {
      statusText = `✅ Exatamente na Tabela`;
      fgColor = BLUE_BG;
      textColor = BLUE_TEXT;
    } else {
      statusText = `🟡 Próximo da Tabela (${varPct > 0 ? `+${varPct.toFixed(1)}` : varPct.toFixed(1)}%)`;
      fgColor = AMBER_BG;
      textColor = AMBER_TEXT;
    }

    const dataRow = sheet.addRow([
      item.product_id ? item.product_id.substring(0, 8).toUpperCase() : 'PRD-AUTO',
      item.product_name || '',
      item.category || '',
      count,
      minVal,
      avgVal,
      maxVal,
      tblVal,
      varPct / 100, // Excel percent decimal format
      statusText
    ]);
    dataRow.height = 20;

    const bgRowColor = isAlt ? `FF${ALT_GRAY}` : 'FFFFFFFF';

    dataRow.eachCell((cell, colNum) => {
      const isCurrency = colNum >= 5 && colNum <= 8;
      const isPercent  = colNum === 9;
      const isStatus   = colNum === 10;

      if (isStatus) {
        cell.style = {
          font:      { name: 'Calibri', size: 10, bold: true, color: { argb: `FF${textColor}` } },
          fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${fgColor}` } },
          alignment: { vertical: 'middle', horizontal: 'center' },
          border:    thinBorder
        };
      } else {
        cell.style = {
          font:      { name: 'Calibri', size: 10, color: { argb: 'FF1A1A1A' } },
          fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: bgRowColor } },
          alignment: {
            vertical:   'middle',
            horizontal: isCurrency || isPercent ? 'right' : (colNum <= 2 ? 'left' : 'center')
          },
          border:    thinBorder,
          numFmt:    isCurrency ? currencyFormat : (isPercent ? '+0.0%;-0.0%;0.0%' : '@')
        };
      }
    });
  });

  // 5. LINHA DE TOTAIS
  const avgPracticed = items.length > 0 ? sumAvgPrice / items.length : 0;
  const avgTable     = items.length > 0 ? sumTablePrice / items.length : 0;
  const avgVar       = avgTable > 0 ? (avgPracticed - avgTable) / avgTable : 0;

  const totalRow = sheet.addRow([
    'TOTAIS / MÉDIAS CONSOLIDADAS', '', '', totalBudgetsCount, '', avgPracticed, '', avgTable, avgVar, '📊 Margem Consolidada'
  ]);
  sheet.mergeCells(`A${totalRow.number}:C${totalRow.number}`);
  totalRow.height = 24;

  totalRow.eachCell((cell, colNum) => {
    const isCurrency = colNum === 6 || colNum === 8;
    const isPercent  = colNum === 9;
    cell.style = {
      font:      { name: 'Calibri', size: 10, bold: true, color: { argb: `FF${DARK_BLUE}` } },
      fill:      { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } },
      alignment: { vertical: 'middle', horizontal: isCurrency || isPercent ? 'right' : 'center' },
      border:    {
        top:    { style: 'medium', color: { argb: `FF${DARK_BLUE}` } },
        bottom: { style: 'medium', color: { argb: `FF${DARK_BLUE}` } },
        left:   thinBorder.left,
        right:  thinBorder.right
      },
      numFmt: isCurrency ? currencyFormat : (isPercent ? '+0.0%;-0.0%;0.0%' : '@')
    };
  });

  sheet.addRow([]); // Spacer

  // 6. BLOCCO LEGENDA DE MARGENS
  const legHeaderRow = sheet.addRow(['📌 LEGENDA DE STATUS DE MARGEM PRATICADA', '', '', '', '', '', '', '', '', '']);
  sheet.mergeCells(`A${legHeaderRow.number}:J${legHeaderRow.number}`);
  legHeaderRow.getCell(1).style = {
    font: { name: 'Calibri', size: 10, bold: true, color: { argb: `FF${DARK_BLUE}` } }
  };

  const legends = [
    '🟢 Acima da Tabela (≥ +10%): Margem alta praticada sobre a tabela oficial.',
    '🟡 Próximo da Tabela (-10% a +10%): Margem alinhada dentro da faixa esperada.',
    '🔴 Abaixo da Tabela (≤ -10%): Desconto elevado concedido, requer atenção dos gestores.',
    '✅ Exatamente na Tabela (0%): Preço idêntico ao cadastro da tabela de vidros.'
  ];

  legends.forEach(leg => {
    const lRow = sheet.addRow([leg, '', '', '', '', '', '', '', '', '']);
    sheet.mergeCells(`A${lRow.number}:J${lRow.number}`);
    lRow.getCell(1).style = {
      font: { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF4B5563' } }
    };
  });

  // Ajuste automático de largura de colunas
  sheet.columns.forEach(col => {
    if (!col.key) return;
    let maxLen = col.header ? String(col.header).length : 0;
    col.eachCell?.({ includeEmpty: false }, cell => {
      const val = cell.value;
      if (val !== null && val !== undefined) {
        const len = String(val).length;
        if (len > maxLen) maxLen = len;
      }
    });
    col.width = Math.min(Math.max(maxLen + 4, 12), 45);
  });

  // Congelar cabeçalho (panes)
  sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 4 }];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
