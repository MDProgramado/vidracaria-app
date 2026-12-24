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

export const formatCPF = (val: string): string => {
  if (!val) return '';
  let v = val.replace(/\D/g, '');
  if (v.length > 11) v = v.slice(0, 11);
  return v.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
          .replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3')
          .replace(/(\d{3})(\d{1,3})/, '$1.$2');
};

export const formatCNPJ = (val: string): string => {
  if (!val) return '';
  let v = val.replace(/\D/g, '');
  if (v.length > 14) v = v.slice(0, 14);
  return v.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
          .replace(/^(\d{2})(\d{3})(\d{3})(\d{1,4})/, '$1.$2.$3/$4')
          .replace(/^(\d{2})(\d{3})(\d{1,3})/, '$1.$2.$3')
          .replace(/^(\d{2})(\d{1,3})/, '$1.$2');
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
  APROVADO: 'Aprovado',
  RECUSADO: 'Recusado',
  REJEITADO: 'Rejeitado',
  CANCELADO: 'Cancelado',
  EXPIRADO: 'Expirado',
  INCOMPLETO: 'Incompleto',
  RASCUNHO: 'Rascunho',
  AGUARDANDO_COMPRA: 'Aguardando Compra',
  MATERIAIS_COMPRADOS: 'Materiais Comprados',
  EM_CORTE_MONTAGEM: 'Em Corte/Montagem',
  PRONTO_PARA_INSTALACAO: 'Pronto p/ Instalação',
  EM_INSTALACAO: 'Em Instalação',
  CONCLUIDO_AGUARDANDO_PAGAMENTO: 'Aguardando Pagamento',
  FINALIZADO: 'Finalizado',
  PENDENTE: 'Pendente',
  PAGO: 'Pago',
  PARCIAL: 'Parcial',
  ATRASADO: 'Atrasado',
  EM_ABERTO: 'Em Aberto'
};

export function translateBudgetStatus(status: string | null | undefined): string {
  if (!status) return 'Em Elaboração';
  return BUDGET_STATUS_LABELS[status] || status;
}

export const translateStatus = translateBudgetStatus;

export function formatClientCode(code: number | string | null | undefined, idFallback?: string): string {
  if (code !== null && code !== undefined && code !== '') {
    const parsed = parseInt(String(code), 10);
    if (!isNaN(parsed)) {
      return `CLI-${String(parsed).padStart(4, '0')}`;
    }
    if (String(code).startsWith('CLI-')) return String(code);
  }
  if (idFallback) {
    return `CLI-${idFallback.substring(0, 4).toUpperCase()}`;
  }
  return 'CLI-0000';
}
