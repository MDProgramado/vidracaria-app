export const formatPhone = (val: string): string => {
  if (!val) return '';
  let v = val.replace(/\D/g, '');
  if (v.length > 11) v = v.slice(0, 11);
  if (v.length > 10) {
    return v.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3');
  } else if (v.length > 6) {
    return v.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3');
  } else if (v.length > 2) {
    return v.replace(/^(\d{2})(\d{0,5})/, '($1) $2');
  } else if (v.length > 0) {
    return v.replace(/^(\d{0,2})/, '($1');
  }
  return v;
};

export function formatCurrency(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  if (isNaN(num)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateVal: string | Date | null | undefined): string {
  if (!dateVal) return new Date().toLocaleDateString('pt-BR');
  const date = new Date(dateVal);
  if (isNaN(date.getTime())) return new Date().toLocaleDateString('pt-BR');
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export function formatBudgetNumber(num: number | string | null | undefined, idFallback?: string): string {
  if (num !== null && num !== undefined && num !== '') {
    const parsed = parseInt(String(num), 10);
    if (!isNaN(parsed)) {
      return `#${String(parsed).padStart(4, '0')}`;
    }
    if (String(num).startsWith('#')) return String(num);
  }
  if (idFallback) {
    const shortId = idFallback.substring(0, 8);
    return `#${shortId}`;
  }
  return '#0000';
}

export const BUDGET_STATUS_LABELS: Record<string, string> = {
  EM_ELABORACAO: 'Em Elaboração',
  ENVIADO_AGUARDANDO_APROVACAO: 'Aguardando Aprovação',
  AGUARDANDO_MEDICAO: 'Aguardando Medição',
  MEDICAO_REALIZADA: 'Medição Realizada',
  APROVADO_OS_GERADA: 'Aprovado (OS Gerada)',
  RECUSADO: 'Recusado',
  EXPIRADO: 'Expirado',
  INCOMPLETO: 'Incompleto',
  RASCUNHO: 'Rascunho'
};

export function translateBudgetStatus(status: string | null | undefined): string {
  if (!status) return 'Em Elaboração';
  return BUDGET_STATUS_LABELS[status] || status;
}
