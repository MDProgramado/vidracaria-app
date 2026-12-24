/**
 * Utilitários de formatação compartilhados para PDF, backend e relatórios.
 */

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
