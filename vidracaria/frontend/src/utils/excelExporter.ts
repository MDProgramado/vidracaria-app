/**
 * Utility para exportação de Relatórios Excel (.xls / .xlsx HTML format) com UX visual,
 * formatação executiva, suporte a acentuação e emojis no Microsoft Excel / Google Sheets (PT-BR).
 */

export interface ExcelColumn<T> {
  header: string;
  accessor: (item: T) => string | number;
}

export interface ExcelReportOptions<T> {
  title: string;
  subtitle?: string;
  kpis?: Array<{ label: string; value: string; status?: string }>;
  columns: ExcelColumn<T>[];
  data: T[];
  totals?: Array<{ label: string; values: Record<number, string> }>;
  legends?: string[];
  filename: string;
}

export function exportCustomExcel<T>({
  title,
  subtitle,
  kpis,
  columns,
  data,
  totals,
  legends,
  filename
}: ExcelReportOptions<T>) {
  if (!data || data.length === 0) {
    alert('Nenhum dado disponível para exportar.');
    return;
  }

  const cleanTitle = title.replace(/[^a-zA-Z0-9\s]/g, '');
  const now = new Date();
  const dateStr = now.toLocaleDateString('pt-BR');
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8" />
      <!--[if gte mso 9]>
      <xml>
        <x:ExcelWorkbook>
          <x:ExcelWorksheets>
            <x:ExcelWorksheet>
              <x:Name>${cleanTitle || 'Relatorio'}</x:Name>
              <x:WorksheetOptions>
                <x:DisplayGridlines/>
              </x:WorksheetOptions>
            </x:ExcelWorksheet>
          </x:ExcelWorksheets>
        </x:ExcelWorkbook>
      </xml>
      <![endif]-->
      <style>
        body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #171717; }
        .title-banner { font-size: 14pt; font-weight: bold; color: #1e3a8a; background-color: #f0f4f8; padding: 12px; border: 1px solid #cbd5e1; }
        .subtitle { font-size: 10pt; color: #64748b; margin-bottom: 12px; }
        .section-header { font-size: 11pt; font-weight: bold; background-color: #e2e8f0; color: #0f172a; padding: 6px; border: 1px solid #cbd5e1; }
        
        table { border-collapse: collapse; width: 100%; margin-bottom: 16px; }
        th { background-color: #1e40af; color: #ffffff; font-weight: bold; text-align: left; padding: 8px 12px; border: 1px solid #1e3a8a; }
        td { padding: 7px 12px; border: 1px solid #cbd5e1; vertical-align: middle; }
        tr:nth-child(even) td { background-color: #f8fafc; }
        
        .kpi-th { background-color: #0f172a; color: #ffffff; }
        .total-row td { background-color: #f1f5f9; font-weight: bold; border-top: 2px solid #0f172a; border-bottom: 2px solid #0f172a; }
        .legend-box { font-size: 9.5pt; color: #475569; font-style: italic; background-color: #f8fafc; padding: 8px; border: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="title-banner">📊 VIDRAÇARIA OS — ${title.toUpperCase()}</div>
      <div class="subtitle">Emissão: ${dateStr} às ${timeStr} ${subtitle ? `| ${subtitle}` : ''} | Registros: ${data.length}</div>
      <br />
  `;

  // KPIs
  if (kpis && kpis.length > 0) {
    html += `
      <div class="section-header">🎯 RESUMO EXECUTIVO E KPIS</div>
      <table>
        <thead>
          <tr>
            <th class="kpi-th">INDICADOR</th>
            <th class="kpi-th">VALOR / DESTAQUE</th>
            <th class="kpi-th">STATUS</th>
          </tr>
        </thead>
        <tbody>
    `;
    kpis.forEach(kpi => {
      html += `
        <tr>
          <td><b>${kpi.label}</b></td>
          <td>${kpi.value}</td>
          <td>${kpi.status || '—'}</td>
        </tr>
      `;
    });
    html += `</tbody></table><br />`;
  }

  // Tabela Principal
  html += `
    <div class="section-header">📋 DETALHAMENTO DE DADOS</div>
    <table>
      <thead>
        <tr>
  `;
  columns.forEach(col => {
    html += `<th>${col.header.toUpperCase()}</th>`;
  });
  html += `</tr></thead><tbody>`;

  data.forEach(item => {
    html += `<tr>`;
    columns.forEach(col => {
      const val = col.accessor(item);
      const strVal = val === null || val === undefined ? '—' : String(val);
      html += `<td>${strVal}</td>`;
    });
    html += `</tr>`;
  });

  // Totais
  if (totals && totals.length > 0) {
    totals.forEach(tot => {
      html += `<tr class="total-row">`;
      columns.forEach((_, idx) => {
        if (idx === 0) {
          html += `<td>${tot.label}</td>`;
        } else if (tot.values[idx]) {
          html += `<td>${tot.values[idx]}</td>`;
        } else {
          html += `<td></td>`;
        }
      });
      html += `</tr>`;
    });
  }

  html += `</tbody></table>`;

  // Legendas
  if (legends && legends.length > 0) {
    html += `<br /><div class="section-header">📌 NOTAS E LEGENDAS</div><div class="legend-box">`;
    legends.forEach(leg => {
      html += `<div>• ${leg}</div>`;
    });
    html += `</div>`;
  }

  html += `</body></html>`;

  // Blob com BOM UTF-8 (\uFEFF) e MIME do Excel
  const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const cleanFilename = filename.endsWith('.xls') || filename.endsWith('.xlsx') ? filename : `${filename}.xls`;
  link.setAttribute('download', cleanFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
