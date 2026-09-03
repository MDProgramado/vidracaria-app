/**
 * Utility para exportação de Relatórios CSV com UX visual, formatação executiva,
 * hierarquia de informações, suporte a acentuação e emojis no Excel / Google Sheets (PT-BR).
 */

export interface CSVColumn<T> {
  header: string;
  accessor: (item: T) => string | number;
}

export interface CSVReportOptions<T> {
  title: string;
  subtitle?: string;
  kpis?: Array<{ label: string; value: string; status?: string }>;
  columns: CSVColumn<T>[];
  data: T[];
  totals?: Array<{ label: string; values: Record<number, string> }>;
  legends?: string[];
  filename: string;
}

export function exportCustomCSV<T>({
  title,
  subtitle,
  kpis,
  columns,
  data,
  totals,
  legends,
  filename
}: CSVReportOptions<T>) {
  if (!data || data.length === 0) {
    alert('Nenhum dado disponível para exportar.');
    return;
  }

  const SEP = ';';
  const rows: string[] = [];

  const divider = `"=========================================================================================================="`;
  const subDivider = `"----------------------------------------------------------------------------------------------------------"`;

  // 1. HEADER DE IDENTIFICAÇÃO E MARCA
  rows.push(divider);
  rows.push(`"📊 VIDRAÇARIA OS — ${title.toUpperCase()}"`);
  rows.push(divider);

  const now = new Date();
  const dateStr = now.toLocaleDateString('pt-BR');
  const timeStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  rows.push(`"Emissão: ${dateStr} às ${timeStr}${subtitle ? ` | ${subtitle}` : ''}"`);
  rows.push(`"Total de Registros no Relatório: ${data.length}"`);
  rows.push('');

  // 2. BLOCO DE KPIS / INSIGHTS EXECUTIVOS (Se fornecido)
  if (kpis && kpis.length > 0) {
    rows.push(subDivider);
    rows.push(`"🎯 RESUMO EXECUTIVO E INDICADORES CHAVE (KPIS)"`);
    rows.push(subDivider);
    rows.push([`"INDICADOR"`, `"VALOR / DESTAQUE"`, `"STATUS"`].join(SEP));

    kpis.forEach(kpi => {
      rows.push([
        `"${kpi.label.replace(/"/g, '""')}"`,
        `"${kpi.value.replace(/"/g, '""')}"`,
        `"${(kpi.status || '').replace(/"/g, '""')}"`
      ].join(SEP));
    });
    rows.push('');
  }

  // 3. TABELA PRINCIPAL DE DADOS
  rows.push(subDivider);
  rows.push(`"📋 DETALHAMENTO DE DADOS"` + new Array(columns.length - 1).fill(SEP).join(''));
  rows.push(subDivider);

  // Cabeçalhos de coluna
  const headerRow = columns.map(c => `"${c.header.toUpperCase().replace(/"/g, '""')}"`).join(SEP);
  rows.push(headerRow);

  // Linhas de dados
  data.forEach(item => {
    const rowValues = columns.map(col => {
      const val = col.accessor(item);
      const strVal = val === null || val === undefined ? '' : String(val);
      return `"${strVal.replace(/"/g, '""')}"`;
    });
    rows.push(rowValues.join(SEP));
  });

  // 4. BLOCO DE TOTAIS E FECHAMENTO
  if (totals && totals.length > 0) {
    rows.push('');
    rows.push(subDivider);
    rows.push(`"📊 TOTAIS E FECHAMENTO"` + new Array(columns.length - 1).fill(SEP).join(''));
    rows.push(subDivider);

    totals.forEach(tot => {
      const rowArr = new Array(columns.length).fill('""');
      rowArr[0] = `"${tot.label.replace(/"/g, '""')}"`;

      Object.entries(tot.values).forEach(([colIdxStr, val]) => {
        const colIdx = Number(colIdxStr);
        if (colIdx >= 0 && colIdx < columns.length) {
          rowArr[colIdx] = `"${val.replace(/"/g, '""')}"`;
        }
      });
      rows.push(rowArr.join(SEP));
    });
  }

  // 5. LEGENDA EXPLICATIVA
  if (legends && legends.length > 0) {
    rows.push('');
    rows.push(subDivider);
    rows.push(`"📌 NOTAS E LEGENDAS EXPLICATIVAS"`);
    rows.push(subDivider);
    legends.forEach(leg => {
      rows.push(`"${leg.replace(/"/g, '""')}"`);
    });
    rows.push(divider);
  }

  // GERAR E FAZER DOWNLOAD COM BOM UTF-8 (\uFEFF) E MIME TYPE COMPATÍVEL
  const csvContent = '\uFEFF' + rows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  const cleanFilename = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.setAttribute('download', cleanFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
