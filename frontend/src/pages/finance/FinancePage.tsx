import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { 
  DollarSign, AlertCircle, Clock, CheckCircle, Smartphone, 
  Search, X, Receipt, Calendar, Filter, Download,
  TrendingUp, ArrowUpRight, ChevronLeft, ChevronRight, FileText,
  BarChart3, UserCheck, Eye, CheckCircle2, ShoppingBag,
  ChevronDown, FileSpreadsheet, Save
} from 'lucide-react';
import { formatBudgetNumber } from '../../utils/formatters';
import { exportCustomExcel } from '../../utils/excelExporter';

export const FinancePage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'receivables' | 'paid' | 'history' | 'overview'>('receivables');

  // ── ABA 1: CONTAS A RECEBER ─────────────────────────────────────────
  const [receivables, setReceivables] = useState<any[]>([]);
  const [summary, setSummary] = useState({ total_open: 0, total_overdue: 0, total_upcoming: 0 });
  const [searchTerm, setSearchTerm] = useState('');

  // Modal de Detalhe da Conta Clicável
  const [selectedReceivable, setSelectedReceivable] = useState<any | null>(null);
  const [receivableBudgetItems, setReceivableBudgetItems] = useState<any[]>([]);
  const [loadingBudgetItems, setLoadingBudgetItems] = useState(false);

  // Modal de Relatório
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportPeriod, setReportPeriod] = useState('all');
  const [reportStatus, setReportStatus] = useState('all');
  const [reportFormat, setReportFormat] = useState<'pdf' | 'excel'>('pdf');
  const [generatingReport, setGeneratingReport] = useState(false);
  const [showReportDropdown, setShowReportDropdown] = useState(false);
  const reportDropdownRef = useRef<HTMLDivElement>(null);

  // Due date editing in detail modal
  const [editingDueDate, setEditingDueDate] = useState('');
  const [savingDueDate, setSavingDueDate] = useState(false);

  // Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<any>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PIX');
  const [isQuitting, setIsQuitting] = useState(false);

  // ── ABA CONTAS RECEBIDAS ───────────────────────────────────────────
  const [paidAccounts, setPaidAccounts] = useState<any[]>([]);
  const [paidTotal, setPaidTotal] = useState(0);
  const [paidSearch, setPaidSearch] = useState('');
  const [paidStart, setPaidStart] = useState('');
  const [paidEnd, setPaidEnd] = useState('');
  const [paidLoading, setPaidLoading] = useState(false);

  // ── ABA 3: HISTÓRICO COMPLETO ──────────────────────────────────────
  const [historyData, setHistoryData] = useState<any[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Filtros de histórico
  const [historyPeriod, setHistoryPeriod] = useState('all');
  const [historyType, setHistoryType] = useState('all');
  const [historyStart, setHistoryStart] = useState('');
  const [historyEnd, setHistoryEnd] = useState('');

  // ── ABA 4: VISÃO GERAL ─────────────────────────────────────────────
  const [overview, setOverview] = useState<any>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // ── FETCH CONTAS A RECEBER ─────────────────────────────────────────
  const fetchReceivables = useCallback(async () => {
    try {
      const [recRes, sumRes] = await Promise.all([
        api.get(`/finance/receivable?search=${searchTerm}`),
        api.get('/finance/receivable/summary')
      ]);
      setReceivables(recRes.data);
      setSummary(sumRes.data);
    } catch (err: any) {
      console.error('Erro ao carregar dados financeiros:', err);
    }
  }, [searchTerm]);

  useEffect(() => {
    if (activeTab === 'receivables') {
      const timer = setTimeout(() => {
        fetchReceivables();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [fetchReceivables, activeTab]);

  // ── FETCH CONTAS RECEBIDAS ─────────────────────────────────────────
  const fetchPaidAccounts = useCallback(async () => {
    setPaidLoading(true);
    try {
      let url = `/finance/paid?search=${paidSearch}`;
      if (paidStart) url += `&start=${paidStart}`;
      if (paidEnd) url += `&end=${paidEnd}`;
      const res = await api.get(url);
      setPaidAccounts(res.data.rows || []);
      setPaidTotal(res.data.total_received || 0);
    } catch (err: any) {
      console.error('Erro ao carregar contas recebidas:', err);
    } finally {
      setPaidLoading(false);
    }
  }, [paidSearch, paidStart, paidEnd]);

  useEffect(() => {
    if (activeTab === 'paid') {
      const timer = setTimeout(() => {
        fetchPaidAccounts();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [fetchPaidAccounts, activeTab]);

  // ── FETCH HISTÓRICO ────────────────────────────────────────────────
  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      let url = `/finance/history?page=${historyPage}&limit=20&period=${historyPeriod}&type=${historyType}`;
      if (historyStart) url += `&start=${historyStart}`;
      if (historyEnd) url += `&end=${historyEnd}`;
      const res = await api.get(url);
      setHistoryData(res.data.data);
      setHistoryTotal(res.data.total);
      setHistoryTotalPages(res.data.totalPages);
    } catch (err: any) {
      console.error('Erro ao carregar histórico:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage, historyPeriod, historyType]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory();
    }
  }, [fetchHistory, activeTab]);

  // ── FETCH VISÃO GERAL ──────────────────────────────────────────────
  const fetchOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await api.get('/finance/overview');
      setOverview(res.data);
    } catch (err: any) {
      console.error('Erro ao carregar visão geral:', err);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'overview') {
      fetchOverview();
    }
  }, [fetchOverview, activeTab]);

  // ── HANDLERS DA ABA RECEBÍVEIS ──────────────────────────────────────
  const openPaymentModal = (order: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setPaymentOrder(order);
    setPaymentAmount(order.balance.toString());
    setIsQuitting(true);
    setShowPaymentModal(true);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const amt = parseFloat(paymentAmount);
      if (amt <= 0) return alert('O valor deve ser maior que zero.');
      if (amt > paymentOrder.balance) return alert('O valor excede o saldo devedor!');

      await api.post('/finance/payments', {
        order_id: paymentOrder.id,
        amount: amt,
        payment_type: isQuitting ? 'SALDO' : 'ENTRADA',
        method: paymentMethod
      });

      alert('Pagamento registrado com sucesso!');
      setShowPaymentModal(false);
      setSelectedReceivable(null);
      fetchReceivables();
    } catch (err: any) {
      alert('Erro ao registrar pagamento: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleSendBill = async (orderId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await api.post(`/finance/send-bill/${orderId}`, {});
      if (!res.data.has_pix && !res.data.company?.bank_name) {
        if (confirm('Aviso: As configurações de pagamento (PIX / Dados Bancários) ainda não foram cadastradas.\n\nDeseja ir para a tela de Configurações da Empresa para cadastrar agora?')) {
          navigate('/config/company');
          return;
        }
      }
      window.open(res.data.url, '_blank');
      fetchReceivables();
    } catch (err: any) {
      alert('Erro ao gerar cobrança: ' + (err.response?.data?.error || err.message));
    }
  };

  // Click na linha para abrir detalhe completo
  const openDetailModal = async (r: any) => {
    setSelectedReceivable(r);
    setEditingDueDate(r.due_date ? r.due_date.substring(0, 10) : '');
    setLoadingBudgetItems(true);
    setReceivableBudgetItems([]);
    if (r.budget_id) {
      try {
        const res = await api.get(`/budgets/${r.budget_id}`);
        setReceivableBudgetItems(res.data.items || []);
      } catch (err) {
        setReceivableBudgetItems([]);
      } finally {
        setLoadingBudgetItems(false);
      }
    } else {
      setLoadingBudgetItems(false);
    }
  };

  // ── GERAR RELATÓRIO (PDF / Excel) ───────────────────────────────
  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    try {
      const endpoint = reportFormat === 'pdf' ? '/finance/report/pdf' : '/finance/report/excel';
      const response = await api.post(endpoint,
        { period: reportPeriod, status: reportStatus },
        { responseType: 'blob' }
      );

      const ext      = reportFormat === 'pdf' ? 'pdf' : 'xlsx';
      const mimeType = reportFormat === 'pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const blob = new Blob([response.data], { type: mimeType });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `relatorio_financeiro_${new Date().toISOString().slice(0, 10)}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      setShowReportModal(false);
    } catch (err: any) {
      alert('Erro ao gerar relatório: ' + (err.response?.data?.error || err.message));
    } finally {
      setGeneratingReport(false);
    }
  };

  // ── SALVAR DATA DE VENCIMENTO ─────────────────────────────────────────
  const handleSaveDueDate = async () => {
    if (!selectedReceivable || !editingDueDate) return;
    setSavingDueDate(true);
    try {
      const res = await api.put(`/orders/${selectedReceivable.id}/due-date`, { due_date: editingDueDate });
      const updated = { ...selectedReceivable, due_date: editingDueDate, ...res.data };
      setSelectedReceivable(updated);
      // Reflect in main table
      setReceivables(prev => prev.map(r => r.id === selectedReceivable.id ? { ...r, due_date: editingDueDate } : r));
    } catch (err: any) {
      alert('Erro ao salvar vencimento: ' + (err.response?.data?.error || err.message));
    } finally {
      setSavingDueDate(false);
    }
  };

  // ── EXPORTAR HISTÓRICO EXCEL ─────────────────────────────────────────
  const exportHistoryExcel = () => {
    if (!historyData.length) return alert('Nenhum dado para exportar.');

    let totalEntradas = 0;
    let totalSaidas = 0;

    const dataFormatted = historyData.map(row => {
      const val = Number(row.value || 0);
      const isEntrada = (row.type || '').toUpperCase().includes('RECEBIMENTO') || (row.type || '').toUpperCase().includes('ENTRADA');
      
      if (isEntrada) totalEntradas += val;
      else totalSaidas += val;

      const typeLabel = isEntrada ? '🟢 ENTRADA' : '🔴 SAÍDA';
      const statusLabel = (row.status || '').toUpperCase() === 'CONCLUIDO' || (row.status || '').toUpperCase() === 'PAGO' || (row.status || '').toUpperCase() === 'RECEBIDO'
        ? `🟢 ${row.status}`
        : `🟡 ${row.status || 'PENDENTE'}`;

      return {
        date: row.date ? new Date(row.date).toLocaleDateString('pt-BR') : '—',
        type: typeLabel,
        client: row.client_name || '—',
        description: row.description || '—',
        value: `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
        status: statusLabel
      };
    });

    const saldoLiquido = totalEntradas - totalSaidas;

    exportCustomExcel({
      title: 'HISTÓRICO FINANCEIRO COMPLETO',
      subtitle: `Visão Geral de Movimentações`,
      filename: `historico_financeiro_${new Date().toISOString().slice(0, 10)}.xls`,
      kpis: [
        {
          label: 'Total de Entradas (Recebimentos)',
          value: `R$ ${totalEntradas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          status: '🟢 Recebido / A Receber'
        },
        {
          label: 'Total de Saídas (Despesas)',
          value: `R$ ${totalSaidas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          status: '🔴 Pagamentos / Custos'
        },
        {
          label: 'Saldo Líquido Acumulado',
          value: `R$ ${saldoLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          status: saldoLiquido >= 0 ? '⭐ Saldo Positivo' : '⚠️ Saldo Negativo'
        }
      ],
      columns: [
        { header: 'DATA', accessor: item => item.date },
        { header: 'TIPO DE OPERAÇÃO', accessor: item => item.type },
        { header: 'CLIENTE / FORNECEDOR', accessor: item => item.client },
        { header: 'DESCRIÇÃO', accessor: item => item.description },
        { header: 'VALOR (R$)', accessor: item => item.value },
        { header: 'STATUS FINANCEIRO', accessor: item => item.status }
      ],
      data: dataFormatted,
      totals: [
        {
          label: 'TOTAL ENTRADAS ACUMULADAS',
          values: { 4: `R$ ${totalEntradas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 5: '🟢 Entradas' }
        },
        {
          label: 'TOTAL SAÍDAS ACUMULADAS',
          values: { 4: `R$ ${totalSaidas.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 5: '🔴 Saídas' }
        },
        {
          label: 'SALDO LÍQUIDO FINAL',
          values: { 4: `R$ ${saldoLiquido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 5: '⭐ Saldo Final' }
        }
      ],
      legends: [
        '🟢 ENTRADA: Valores recebidos ou previstos a receber de clientes.',
        '🔴 SAÍDA: Despesas operacionais, pagamentos de fornecedores e custos.',
        '🟢 RECEBIDO / PAGO: Transação totalmente liquidada.',
        '🟡 PENDENTE: Transação agendada aguardando liquidação.'
      ]
    });
  };

  // ── HELPERS DE FORMATAÇÃO ───────────────────────────────────────────
  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
  };

  const formatDueDate = (dateStr: string | null) => {
    if (!dateStr) return { text: '—', badge: null, statusClass: 'text-neutral-400', countdown: null };

    const due = new Date(dateStr);
    due.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 3600 * 24));
    const formatted = due.toLocaleDateString('pt-BR');

    if (diffDays < 0) {
      const daysAgo = Math.abs(diffDays);
      return {
        text: formatted,
        badge: `Vencido há ${daysAgo}d`,
        statusClass: 'text-red-700 font-bold bg-red-100 border border-red-200',
        countdown: `há ${daysAgo} dia${daysAgo !== 1 ? 's' : ''}`,
      };
    } else if (diffDays === 0) {
      return {
        text: formatted,
        badge: 'Vence Hoje!',
        statusClass: 'text-red-700 font-bold bg-red-100 border border-red-300 animate-pulse',
        countdown: 'hoje',
      };
    } else if (diffDays <= 3) {
      return {
        text: formatted,
        badge: `Vence em ${diffDays}d`,
        statusClass: 'text-red-600 font-bold bg-red-50 border border-red-200',
        countdown: `em ${diffDays} dia${diffDays !== 1 ? 's' : ''}`,
      };
    } else if (diffDays <= 7) {
      return {
        text: formatted,
        badge: `Vence em ${diffDays}d`,
        statusClass: 'text-amber-700 font-semibold bg-amber-50 border border-amber-200',
        countdown: `em ${diffDays} dias`,
      };
    } else if (diffDays <= 30) {
      return {
        text: formatted,
        badge: `em ${diffDays}d`,
        statusClass: 'text-blue-700 font-medium bg-blue-50 border border-blue-100',
        countdown: `em ${diffDays} dias`,
      };
    }
    return {
      text: formatted,
      badge: null,
      statusClass: 'text-neutral-500 font-medium',
      countdown: null,
    };
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PAGO':
        return <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><CheckCircle size={12}/> Quitado</span>;
      case 'VENCIDO':
        return <span className="bg-red-50 text-red-700 border border-red-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><AlertCircle size={12}/> Vencido</span>;
      case 'A_VENCER':
        return <span className="bg-blue-50 text-blue-700 border border-blue-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><Clock size={12}/> A Vencer</span>;
      default:
        return <span className="bg-amber-50 text-amber-700 border border-amber-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><Clock size={12}/> Aguardando</span>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Top Header & Abas */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <DollarSign className="text-emerald-600" size={26} />
            Módulo Financeiro
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Gestão de contas a receber, histórico e resultados da vidraçaria.</p>
        </div>

        {/* Tab Buttons */}
        <div className="flex bg-neutral-100 p-1 rounded-xl font-medium text-sm gap-1 self-start md:self-auto overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab('receivables')}
            className={`px-3.5 py-2 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'receivables'
                ? 'bg-white text-blue-700 shadow-sm font-bold'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Receipt size={15} />
            Contas a Receber
          </button>

          <button
            onClick={() => setActiveTab('paid')}
            className={`px-3.5 py-2 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'paid'
                ? 'bg-white text-blue-700 shadow-sm font-bold'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <CheckCircle2 size={15} />
            Contas Recebidas
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`px-3.5 py-2 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'history'
                ? 'bg-white text-blue-700 shadow-sm font-bold'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Clock size={15} />
            Histórico Completo
          </button>

          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3.5 py-2 rounded-lg transition-all flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-white text-blue-700 shadow-sm font-bold'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <BarChart3 size={15} />
            Visão Geral
          </button>
        </div>
      </div>

      {/* ── ABA 1: CONTAS A RECEBER ────────────────────────────────────── */}
      {activeTab === 'receivables' && (
        <div className="space-y-6 animate-fade-in">
          {/* Top Bar com Busca & Relatório */}
          <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400" size={18} />
              <input 
                type="text" 
                placeholder="Buscar cliente..." 
                className="pl-9 pr-4 py-2 border border-neutral-200 text-neutral-900 text-sm rounded-lg w-full bg-white focus:ring-blue-500 focus:border-blue-500 transition-colors shadow-sm"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div className="relative" ref={reportDropdownRef}>
              <button
                onClick={() => setShowReportDropdown(v => !v)}
                className="bg-neutral-900 hover:bg-neutral-800 text-white font-medium px-4 py-2 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
              >
                <Download size={16} />
                Gerar Relatório
                <ChevronDown size={14} className={`transition-transform ${showReportDropdown ? 'rotate-180' : ''}`} />
              </button>
              {showReportDropdown && (
                <div className="absolute right-0 mt-1 w-44 bg-white border border-neutral-200 rounded-xl shadow-xl z-30 overflow-hidden">
                  <button
                    onClick={() => { setReportFormat('pdf'); setShowReportModal(true); setShowReportDropdown(false); }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-700 hover:bg-red-50 hover:text-red-700 transition-colors"
                  >
                    <FileText size={15} className="text-red-500" /> PDF
                  </button>
                  <button
                    onClick={() => { setReportFormat('excel'); setShowReportModal(true); setShowReportDropdown(false); }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                  >
                    <FileSpreadsheet size={15} className="text-emerald-500" /> Excel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Resumo Financeiro */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 text-neutral-500 font-medium text-xs mb-2 uppercase tracking-wider">
                <Receipt size={16} /> Total em Aberto
              </div>
              <p className="text-3xl font-bold text-blue-600 tracking-tight">{formatBRL(summary.total_open)}</p>
            </div>
            
            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 text-neutral-500 font-medium text-xs mb-2 uppercase tracking-wider">
                <AlertCircle size={16} className="text-red-500" /> Total Vencido
              </div>
              <p className="text-3xl font-bold text-red-600 tracking-tight">{formatBRL(summary.total_overdue)}</p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 text-neutral-500 font-medium text-xs mb-2 uppercase tracking-wider">
                <Clock size={16} className="text-amber-500" /> A Vencer (Próx. 30 dias)
              </div>
              <p className="text-3xl font-bold text-amber-600 tracking-tight">{formatBRL(summary.total_upcoming)}</p>
            </div>
          </div>

          {/* Tabela de Recebíveis */}
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                    <th className="px-6 py-4">Status Pagamento</th>
                    <th className="px-6 py-4">OS / Cliente</th>
                    <th className="px-6 py-4 text-right">Valor Total</th>
                    <th className="px-6 py-4 text-center">Vencimento</th>
                    <th className="px-6 py-4 text-right">Saldo Devedor</th>
                    <th className="px-6 py-4 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {receivables.map(r => {
                    const dueInfo = formatDueDate(r.due_date);
                    return (
                      <tr 
                        key={r.id} 
                        onClick={() => openDetailModal(r)}
                        className="hover:bg-blue-50/40 transition-colors bg-white cursor-pointer group"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(r.payment_status)}</td>
                        <td className="px-6 py-4">
                          <div className="font-semibold text-neutral-900 text-sm flex items-center gap-2 group-hover:text-blue-600 transition-colors">
                            <span className="text-neutral-500 font-mono text-xs bg-neutral-100 px-1.5 py-0.5 rounded">{formatBudgetNumber(r.order_number, r.id)}</span>
                            {r.client_name}
                          </div>
                          {r.client_phone && (
                            <div className="text-xs text-neutral-400 mt-0.5">{r.client_phone}</div>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right font-medium text-neutral-600 text-sm whitespace-nowrap">
                          {formatBRL(r.total_price ?? r.total ?? 0)}
                        </td>
                        <td className="px-6 py-4 text-center whitespace-nowrap">
                          {dueInfo.badge ? (
                            <span className={`text-xs px-2 py-1 rounded-md inline-flex items-center gap-1 ${dueInfo.statusClass}`}>
                              {dueInfo.text} · {dueInfo.badge}
                            </span>
                          ) : (
                            <span className={`text-sm ${dueInfo.statusClass}`}>{dueInfo.text}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <span className={`font-bold text-base ${r.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                            {formatBRL(r.balance)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap justify-center gap-2">
                            {r.balance > 0 && (
                              <>
                                <button 
                                  onClick={(e) => openPaymentModal(r, e)}
                                  className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-md font-semibold flex items-center gap-1 text-xs transition-colors min-h-[44px] active:scale-95"
                                >
                                  <DollarSign size={14}/> Baixar
                                </button>
                                <button 
                                  onClick={(e) => handleSendBill(r.id, e)}
                                  className="bg-emerald-600 text-white hover:bg-emerald-700 px-3 py-1.5 rounded-md font-semibold flex items-center gap-1 text-xs shadow-sm transition-colors min-h-[44px] active:scale-95"
                                  title="Cobrar via WhatsApp"
                                >
                                  <Smartphone size={14}/> Cobrar
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {receivables.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-neutral-400 bg-neutral-50/50 font-medium">
                        Nenhum recebível encontrado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden p-4 space-y-3 bg-neutral-50/30">
              {receivables.map(r => {
                const dueInfo = formatDueDate(r.due_date);
                return (
                  <div 
                    key={r.id} 
                    onClick={() => openDetailModal(r)}
                    className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm space-y-3 cursor-pointer hover:border-blue-300 transition-colors"
                  >
                    <div className="flex justify-between items-start">
                      {getStatusBadge(r.payment_status)}
                      <span className="text-xs text-neutral-500 font-mono bg-neutral-100 px-2 py-0.5 rounded">OS {formatBudgetNumber(r.order_number, r.id)}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-neutral-900 text-sm">{r.client_name}</h3>
                      <p className="text-xs text-neutral-500">Vencimento: <strong className={dueInfo.statusClass}>{dueInfo.text}</strong></p>
                    </div>
                    <div className="flex flex-wrap justify-between items-end border-t border-neutral-100 pt-3 gap-2">
                      <div>
                        <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Saldo Devedor</p>
                        <p className={`text-lg font-bold ${r.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                          {formatBRL(r.balance)}
                        </p>
                      </div>
                      {r.balance > 0 && (
                        <div className="flex flex-wrap gap-2">
                          <button 
                            onClick={(e) => openPaymentModal(r, e)} 
                            className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl font-semibold text-xs flex items-center gap-1 min-h-[44px] active:scale-95"
                          >
                            <DollarSign size={14} /> Baixar
                          </button>
                          <button 
                            onClick={(e) => handleSendBill(r.id, e)} 
                            className="bg-emerald-600 text-white px-3 py-1.5 rounded-xl font-semibold text-xs flex items-center gap-1 shadow-sm min-h-[44px] active:scale-95"
                          >
                            <Smartphone size={14} /> Cobrar
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ── ABA 2: CONTAS RECEBIDAS (NOVAS RECEBIDAS) ──────────────────── */}
      {activeTab === 'paid' && (
        <div className="space-y-6 animate-fade-in">
          {/* Top Filters */}
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400" size={18} />
                <input 
                  type="text" 
                  placeholder="Buscar cliente..." 
                  className="pl-9 pr-4 py-2 border border-neutral-200 text-neutral-900 text-sm rounded-lg w-full bg-white focus:ring-blue-500 focus:border-blue-500 shadow-sm"
                  value={paidSearch}
                  onChange={e => setPaidSearch(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-600">
                <Calendar size={16} className="shrink-0" />
                <input 
                  type="date"
                  value={paidStart}
                  onChange={e => setPaidStart(e.target.value)}
                  className="w-full sm:w-auto h-11 border border-neutral-200 text-xs rounded-xl px-3 bg-white"
                />
                <span className="text-neutral-400">até</span>
                <input 
                  type="date"
                  value={paidEnd}
                  onChange={e => setPaidEnd(e.target.value)}
                  className="w-full sm:w-auto h-11 border border-neutral-200 text-xs rounded-xl px-3 bg-white"
                />
                {(paidStart || paidEnd) && (
                  <button 
                    onClick={() => { setPaidStart(''); setPaidEnd(''); }} 
                    className="text-xs text-red-600 hover:underline font-semibold ml-1"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl flex items-center gap-3 w-full md:w-auto">
              <CheckCircle2 size={24} className="text-emerald-600" />
              <div>
                <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Total Recebido no Período</p>
                <p className="text-xl font-bold text-emerald-700 tracking-tight">{formatBRL(paidTotal)}</p>
              </div>
            </div>
          </div>

          {/* Paid Table */}
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
            {paidLoading ? (
              <div className="p-12 text-center text-neutral-400 font-medium">Carregando contas recebidas...</div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                        <th className="px-6 py-4">OS</th>
                        <th className="px-6 py-4">Cliente</th>
                        <th className="px-6 py-4 text-center">Data Recebimento</th>
                        <th className="px-6 py-4 text-center">Forma de Pagamento</th>
                        <th className="px-6 py-4 text-right">Valor Recebido</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {paidAccounts.map((p: any) => (
                        <tr key={p.payment_id} className="hover:bg-neutral-50/50 transition-colors bg-white">
                          <td className="px-6 py-4 font-mono font-bold text-sm text-neutral-900">
                            OS {formatBudgetNumber(p.order_number, p.order_id)}
                          </td>
                          <td className="px-6 py-4 font-medium text-neutral-900 text-sm">
                            {p.client_name}
                            {p.client_phone && <span className="block text-xs text-neutral-400">{p.client_phone}</span>}
                          </td>
                          <td className="px-6 py-4 text-center text-sm text-neutral-600 whitespace-nowrap">
                            {p.paid_at ? new Date(p.paid_at).toLocaleDateString('pt-BR') : '—'}
                          </td>
                          <td className="px-6 py-4 text-center whitespace-nowrap">
                            <span className="bg-neutral-100 text-neutral-700 text-xs px-2.5 py-1 rounded-md font-medium">
                              {p.payment_method || 'PIX'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right font-bold text-emerald-600 text-base whitespace-nowrap">
                            {formatBRL(Number(p.amount || 0))}
                          </td>
                        </tr>
                      ))}

                      {paidAccounts.length === 0 && (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-neutral-400 bg-neutral-50/50 font-medium">
                            Nenhum pagamento registrado no período selecionado.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View */}
                <div className="block md:hidden divide-y divide-neutral-100">
                  {paidAccounts.map((p: any) => (
                    <div key={p.payment_id} className="p-4 space-y-2 bg-white">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-mono font-bold text-xs bg-neutral-100 text-neutral-800 px-2 py-0.5 rounded">
                            OS {formatBudgetNumber(p.order_number, p.order_id)}
                          </span>
                          <p className="font-bold text-neutral-900 text-sm mt-1.5">{p.client_name}</p>
                          {p.client_phone && <p className="text-xs text-neutral-500">{p.client_phone}</p>}
                        </div>
                        <span className="bg-emerald-50 text-emerald-700 text-xs px-2.5 py-1 rounded-md font-bold border border-emerald-200">
                          {formatBRL(Number(p.amount || 0))}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs text-neutral-500 pt-1.5 border-t border-neutral-50">
                        <span>{p.paid_at ? new Date(p.paid_at).toLocaleDateString('pt-BR') : '—'}</span>
                        <span className="bg-neutral-100 text-neutral-700 text-[11px] px-2 py-0.5 rounded font-medium">
                          {p.payment_method || 'PIX'}
                        </span>
                      </div>
                    </div>
                  ))}
                  {paidAccounts.length === 0 && (
                    <div className="p-8 text-center text-neutral-400 bg-neutral-50/50 font-medium text-xs">
                      Nenhum pagamento registrado no período selecionado.
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── ABA 3: HISTÓRICO COMPLETO ────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="space-y-6 animate-fade-in">
          {/* Filtros de Histórico */}
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              <div className="flex items-center gap-2">
                <Filter size={16} className="text-neutral-400" />
                <span className="text-xs font-semibold text-neutral-600 uppercase">Período:</span>
                <select 
                  value={historyPeriod} 
                  onChange={e => { setHistoryPeriod(e.target.value); setHistoryStart(''); setHistoryEnd(''); setHistoryPage(1); }}
                  className="bg-white border border-neutral-200 text-neutral-800 text-xs rounded-lg px-3 py-1.5 font-medium shadow-sm"
                >
                  <option value="all">Todo o histórico</option>
                  <option value="this_month">Este Mês</option>
                  <option value="last_month">Mês Passado</option>
                  <option value="30days">Últimos 30 dias</option>
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs text-neutral-600">
                <Calendar size={15} />
                <input 
                  type="date"
                  value={historyStart}
                  onChange={e => { setHistoryStart(e.target.value); setHistoryPage(1); }}
                  className="px-2.5 py-1.5 border border-neutral-200 text-xs rounded-lg bg-white"
                />
                <span>até</span>
                <input 
                  type="date"
                  value={historyEnd}
                  onChange={e => { setHistoryEnd(e.target.value); setHistoryPage(1); }}
                  className="px-2.5 py-1.5 border border-neutral-200 text-xs rounded-lg bg-white"
                />
                {(historyStart || historyEnd) && (
                  <button 
                    onClick={() => { setHistoryStart(''); setHistoryEnd(''); setHistoryPage(1); }} 
                    className="text-xs text-red-600 hover:underline font-semibold ml-1"
                  >
                    Limpar
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-neutral-600 uppercase">Tipo:</span>
                <select 
                  value={historyType} 
                  onChange={e => { setHistoryType(e.target.value); setHistoryPage(1); }}
                  className="bg-white border border-neutral-200 text-neutral-800 text-xs rounded-lg px-3 py-1.5 font-medium shadow-sm"
                >
                  <option value="all">Todos os tipos</option>
                  <option value="ORCAMENTO">Orçamentos</option>
                  <option value="ORDEM_SERVICO">Ordens de Serviço</option>
                  <option value="PAGAMENTO">Pagamentos</option>
                </select>
              </div>
            </div>

            <button
              onClick={exportHistoryExcel}
              className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-sm min-h-[44px] active:scale-95"
            >
              <FileSpreadsheet size={16} className="text-emerald-600 shrink-0" />
              <span>Exportar Excel</span>
            </button>
          </div>

          {/* Tabela de Histórico */}
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
            {historyLoading ? (
              <div className="p-12 text-center text-neutral-400 font-medium">Carregando histórico...</div>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                        <th className="px-6 py-4">Data</th>
                        <th className="px-6 py-4">Tipo</th>
                        <th className="px-6 py-4">Cliente</th>
                        <th className="px-6 py-4">Descrição</th>
                        <th className="px-6 py-4 text-right">Valor</th>
                        <th className="px-6 py-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {historyData.map(h => (
                        <tr key={h.id + h.type} className="hover:bg-neutral-50/50 transition-colors bg-white">
                          <td className="px-6 py-4 text-sm text-neutral-600 whitespace-nowrap">
                            {h.date ? new Date(h.date).toLocaleDateString('pt-BR') : '—'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`text-xs px-2.5 py-1 rounded-md font-semibold ${
                              h.type === 'PAGAMENTO' 
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                                : h.type === 'ORDEM_SERVICO'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-neutral-100 text-neutral-700'
                            }`}>
                              {h.type === 'PAGAMENTO' ? 'Pagamento' : h.type === 'ORDEM_SERVICO' ? 'OS' : 'Orçamento'}
                            </span>
                          </td>
                          <td className="px-6 py-4 font-semibold text-neutral-900 text-sm whitespace-nowrap">{h.client_name}</td>
                          <td className="px-6 py-4 text-sm text-neutral-600">{h.description}</td>
                          <td className="px-6 py-4 text-right font-bold text-neutral-900 text-sm whitespace-nowrap">
                            {formatBRL(Number(h.value || 0))}
                          </td>
                          <td className="px-6 py-4 text-center whitespace-nowrap">
                            <span className="text-xs font-medium text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded">
                              {h.status}
                            </span>
                          </td>
                        </tr>
                      ))}

                      {historyData.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-neutral-400 bg-neutral-50/50 font-medium">
                            Nenhum registro encontrado no histórico.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards View */}
                <div className="block md:hidden divide-y divide-neutral-100">
                  {historyData.map(h => (
                    <div key={h.id + h.type} className="p-4 space-y-2 bg-white">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                            h.type === 'PAGAMENTO' 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                              : h.type === 'ORDEM_SERVICO'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-neutral-100 text-neutral-700'
                          }`}>
                            {h.type === 'PAGAMENTO' ? 'Pagamento' : h.type === 'ORDEM_SERVICO' ? 'OS' : 'Orçamento'}
                          </span>
                          <p className="font-bold text-neutral-900 text-sm mt-1.5">{h.client_name}</p>
                        </div>
                        <span className="font-bold text-neutral-900 text-sm">
                          {formatBRL(Number(h.value || 0))}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 leading-snug">{h.description}</p>
                      <div className="flex justify-between items-center text-xs text-neutral-400 pt-1.5 border-t border-neutral-50">
                        <span>{h.date ? new Date(h.date).toLocaleDateString('pt-BR') : '—'}</span>
                        <span className="bg-neutral-100 text-neutral-700 text-[11px] px-2 py-0.5 rounded font-medium">
                          {h.status}
                        </span>
                      </div>
                    </div>
                  ))}
                  {historyData.length === 0 && (
                    <div className="p-8 text-center text-neutral-400 bg-neutral-50/50 font-medium text-xs">
                      Nenhum registro encontrado no histórico.
                    </div>
                  )}
                </div>

                {/* Paginação */}
                {historyTotalPages > 1 && (
                  <div className="p-4 border-t border-neutral-100 flex justify-between items-center bg-white">
                    <p className="text-xs text-neutral-500">
                      Exibindo página <strong className="text-neutral-900">{historyPage}</strong> de <strong className="text-neutral-900">{historyTotalPages}</strong> ({historyTotal} registros)
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                        disabled={historyPage === 1}
                        className="p-2 border border-neutral-200 rounded-lg text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 transition-colors"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))}
                        disabled={historyPage === historyTotalPages}
                        className="p-2 border border-neutral-200 rounded-lg text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 transition-colors"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ── ABA 4: VISÃO GERAL ───────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-fade-in">
          {overviewLoading || !overview ? (
            <div className="p-12 text-center text-neutral-400 font-medium">Carregando visão geral financeira...</div>
          ) : (
            <>
              {/* Cards KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
                  <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
                    Faturamento Mês
                    <TrendingUp size={16} className="text-emerald-500" />
                  </div>
                  <p className="text-2xl font-bold text-emerald-600 tracking-tight">{formatBRL(overview.summary.monthly_income)}</p>
                  <p className="text-xs text-neutral-400 mt-1">Recebido neste mês</p>
                </div>

                <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
                  <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
                    Pendente Total
                    <Clock size={16} className="text-blue-500" />
                  </div>
                  <p className="text-2xl font-bold text-blue-600 tracking-tight">{formatBRL(overview.summary.total_pending)}</p>
                  <p className="text-xs text-neutral-400 mt-1">A receber das OS ativas</p>
                </div>

                <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
                  <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
                    Inadimplência
                    <AlertCircle size={16} className="text-red-500" />
                  </div>
                  <p className="text-2xl font-bold text-red-600 tracking-tight">{formatBRL(overview.summary.overdue_total)}</p>
                  <p className="text-xs text-neutral-400 mt-1">{overview.summary.overdue_count} cliente(s) em atraso</p>
                </div>

                <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
                  <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
                    Previsto Próx. Mês
                    <ArrowUpRight size={16} className="text-amber-500" />
                  </div>
                  <p className="text-2xl font-bold text-amber-600 tracking-tight">{formatBRL(overview.summary.total_expected_next_month)}</p>
                  <p className="text-xs text-neutral-400 mt-1">Projeção de vencimento</p>
                </div>
              </div>

              {/* Seção Gráfico e Top Clientes */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Vendas Últimos 6 Meses */}
                <div className="lg:col-span-2 min-w-0 bg-white rounded-xl shadow-sm border border-neutral-200 p-4 sm:p-6">
                  <h3 className="font-bold text-neutral-900 text-base mb-6 flex items-center gap-2">
                    <BarChart3 size={18} className="text-primary-600" />
                    Recebimentos (Últimos 6 Meses)
                  </h3>
                  <div className="h-64 flex items-end gap-3 sm:gap-6 pt-6 pb-2 border-b border-neutral-200 px-2">
                    {overview.monthly_sales.map((m: any, idx: number) => {
                      const maxVal = Math.max(...overview.monthly_sales.map((x: any) => x.total), 1);
                      const pct = Math.min(100, Math.max(10, Math.round((m.total / maxVal) * 100)));
                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                          <span className="text-[10px] font-bold text-neutral-600 opacity-0 group-hover:opacity-100 transition-opacity">
                            {formatBRL(m.total)}
                          </span>
                          <div 
                            style={{ height: `${pct}%` }} 
                            className="w-full bg-primary-500 group-hover:bg-primary-600 rounded-t-md transition-all shadow-sm"
                          />
                          <span className="text-xs font-medium text-neutral-500 capitalize">{m.month}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Clientes */}
                <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex flex-col">
                  <h3 className="font-bold text-neutral-900 text-base mb-6 flex items-center gap-2">
                    <UserCheck size={18} className="text-primary-600" />
                    Top 5 Clientes em Faturamento
                  </h3>

                  <div className="space-y-4 flex-1">
                    {overview.top_clients.map((c: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 border border-neutral-100">
                        <div>
                          <p className="font-bold text-neutral-900 text-sm truncate max-w-[160px]">{c.name}</p>
                          <p className="text-xs text-neutral-500">{c.total_orders} ordem(ns) de serviço</p>
                        </div>
                        <span className="font-bold text-primary-700 text-sm">
                          {formatBRL(c.total_amount)}
                        </span>
                      </div>
                    ))}
                    {overview.top_clients.length === 0 && (
                      <p className="text-sm text-neutral-400 italic text-center py-6">Nenhum cliente no ranking.</p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── MODAL DETALHE DA CONTA CLICÁVEL ───────────────────────────── */}
      {selectedReceivable && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] my-auto">
            <div className="p-5 border-b border-neutral-100 flex justify-between items-start bg-neutral-50/50 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold bg-neutral-200 text-neutral-800 px-2 py-0.5 rounded">
                    OS {formatBudgetNumber(selectedReceivable.order_number, selectedReceivable.id)}
                  </span>
                  {getStatusBadge(selectedReceivable.payment_status)}
                </div>
                <h2 className="text-xl font-bold text-neutral-900 tracking-tight mt-1">{selectedReceivable.client_name}</h2>
                {selectedReceivable.client_phone && (
                  <p className="text-xs text-neutral-500">{selectedReceivable.client_phone}</p>
                )}
              </div>
              <button 
                onClick={() => setSelectedReceivable(null)} 
                className="text-neutral-400 hover:text-neutral-700 p-2 rounded-lg hover:bg-neutral-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X size={22} />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Valores & Saldo */}
              <div className="grid grid-cols-3 gap-4 bg-neutral-50 p-4 rounded-xl border border-neutral-200/80">
                <div>
                  <p className="text-[10px] font-bold text-neutral-400 uppercase">Valor Total</p>
                  <p className="text-lg font-bold text-neutral-900">{formatBRL(selectedReceivable.total_price || selectedReceivable.total || 0)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-neutral-400 uppercase">Total Pago</p>
                  <p className="text-lg font-bold text-emerald-600">{formatBRL(selectedReceivable.total_paid || 0)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-neutral-400 uppercase">Saldo Devedor</p>
                  <p className={`text-lg font-bold ${selectedReceivable.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {formatBRL(selectedReceivable.balance)}
                  </p>
                </div>
              </div>

              {/* Data de Vencimento Editável */}
              <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-neutral-900 text-sm uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar size={15} className="text-amber-600" />
                    Data de Vencimento
                  </h3>
                  {editingDueDate && (
                    <span className="text-xs font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      {new Date(editingDueDate + 'T00:00:00').toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>

                {/* Botões de Atalho */}
                <div className="flex flex-wrap gap-1.5">
                  {[7, 15, 30, 60, 90].map(days => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() + days);
                        setEditingDueDate(d.toISOString().slice(0, 10));
                      }}
                      className="px-2.5 py-1 text-xs font-bold bg-white text-amber-800 border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors"
                    >
                      +{days}d
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="date"
                    value={editingDueDate}
                    onChange={e => setEditingDueDate(e.target.value)}
                    className="flex-1 px-3 py-2 border border-amber-300 rounded-lg text-sm text-neutral-900 bg-white focus:ring-amber-500 focus:border-amber-500"
                  />
                  <button
                    onClick={handleSaveDueDate}
                    disabled={savingDueDate || !editingDueDate}
                    className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold rounded-lg text-xs transition-colors shadow-sm"
                  >
                    <Save size={13} />
                    {savingDueDate ? 'Salvando...' : 'Salvar'}
                  </button>
                </div>
                {!editingDueDate && (
                  <p className="text-xs text-amber-700 mt-1">Não definida — selecione uma data acima.</p>
                )}
              </div>

              {/* Itens do Orçamento */}
              <div>
                <h3 className="font-bold text-neutral-900 text-sm uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ShoppingBag size={16} className="text-blue-600" />
                  Itens do Serviço / Orçamento
                </h3>
                {loadingBudgetItems ? (
                  <p className="text-xs text-neutral-400 py-4 italic">Carregando itens do orçamento...</p>
                ) : receivableBudgetItems.length === 0 ? (
                  <p className="text-xs text-neutral-400 py-3 italic">Nenhum item encontrado no orçamento.</p>
                ) : (
                  <div className="border border-neutral-200 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-left">
                      <thead className="bg-neutral-50 border-b border-neutral-200 font-semibold text-neutral-500">
                        <tr>
                          <th className="p-2.5">Descrição</th>
                          <th className="p-2.5 text-center">Qtd</th>
                          <th className="p-2.5 text-right">Unitário</th>
                          <th className="p-2.5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {receivableBudgetItems.map((item: any) => (
                          <tr key={item.id}>
                            <td className="p-2.5 font-medium text-neutral-900">{item.description}</td>
                            <td className="p-2.5 text-center font-bold">{item.quantity} {item.unit || ''}</td>
                            <td className="p-2.5 text-right">{formatBRL(Number(item.unit_price || 0))}</td>
                            <td className="p-2.5 text-right font-bold text-neutral-900">{formatBRL(Number(item.total_price || 0))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 border-t border-neutral-100 bg-neutral-50/50 flex flex-wrap gap-2 justify-end shrink-0">
              {selectedReceivable.budget_id && (
                <button
                  onClick={() => navigate(`/budgets/${selectedReceivable.budget_id}`)}
                  className="px-3.5 py-2 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-lg hover:bg-neutral-100 text-xs transition-colors flex items-center gap-1.5"
                >
                  <Eye size={14} /> Ver OS Completa
                </button>
              )}
              {selectedReceivable.balance > 0 && (
                <>
                  <button
                    onClick={() => handleSendBill(selectedReceivable.id)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <Smartphone size={14} /> Enviar Cobrança
                  </button>
                  <button
                    onClick={() => openPaymentModal(selectedReceivable)}
                    className="px-3.5 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-bold rounded-lg text-xs transition-colors flex items-center gap-1.5"
                  >
                    <DollarSign size={14} /> Registrar Pagamento
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL GERAR RELATÓRIO ─────────────────────────────────────── */}
      {showReportModal && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center p-6 border-b border-neutral-100">
              <div>
                <h2 className="text-xl font-bold text-neutral-900 tracking-tight">Gerar Relatório Financeiro</h2>
                <p className="text-sm text-neutral-500 mt-1">
                  Formato: <span className="font-bold text-neutral-800 uppercase">{reportFormat}</span>
                </p>
              </div>
              <button onClick={() => setShowReportModal(false)} className="text-neutral-400 hover:text-neutral-700">
                <X size={22} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Format selector */}
              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-2">Formato de Exportação</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['pdf', 'excel'] as const).map(fmt => (
                    <button
                      key={fmt}
                      onClick={() => setReportFormat(fmt)}
                      className={`py-2.5 rounded-xl border text-xs font-bold uppercase flex flex-col items-center gap-1 transition-all ${
                        reportFormat === fmt
                          ? fmt === 'pdf'
                            ? 'bg-red-600 text-white border-red-600 shadow-sm'
                            : 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-neutral-600 border-neutral-200 hover:border-neutral-300'
                      }`}
                    >
                      {fmt === 'pdf'   && <FileText size={16} />}
                      {fmt === 'excel' && <FileSpreadsheet size={16} />}
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-1">Período de Vencimento</label>
                <select
                  value={reportPeriod}
                  onChange={e => setReportPeriod(e.target.value)}
                  className="w-full p-3 border border-neutral-200 rounded-xl text-neutral-900 text-sm font-medium bg-white shadow-sm"
                >
                  <option value="all">Todos os Períodos</option>
                  <option value="this_month">Este Mês</option>
                  <option value="last_month">Mês Passado</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-1">Filtrar por Status</label>
                <select
                  value={reportStatus}
                  onChange={e => setReportStatus(e.target.value)}
                  className="w-full p-3 border border-neutral-200 rounded-xl text-neutral-900 text-sm font-medium bg-white shadow-sm"
                >
                  <option value="all">Todos os Status</option>
                  <option value="pending">Contas em Aberto (Com Saldo)</option>
                  <option value="overdue">Contas Vencidas</option>
                  <option value="paid">Contas Quitadas</option>
                </select>
              </div>
            </div>

            <div className="p-4 border-t border-neutral-100 flex justify-end gap-3 bg-neutral-50/50">
              <button
                onClick={() => setShowReportModal(false)}
                className="py-2.5 px-4 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 text-sm"
              >
                Cancelar
              </button>
              <button
                onClick={handleGenerateReport}
                disabled={generatingReport}
                className={`py-2.5 px-5 font-bold rounded-xl text-sm transition-colors shadow-sm flex items-center gap-2 disabled:opacity-60 ${
                  reportFormat === 'pdf'
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {generatingReport
                  ? 'Gerando...'
                  : (
                    <>
                      {reportFormat === 'pdf'   && <FileText size={16} />}
                      {reportFormat === 'excel' && <FileSpreadsheet size={16} />}
                      Baixar {reportFormat.toUpperCase()}
                    </>
                  )
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL REGISTRAR PAGAMENTO ─────────────────────────────────── */}
      {showPaymentModal && paymentOrder && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-center p-6 border-b border-neutral-100">
              <div>
                <h2 className="text-xl font-bold text-neutral-900 tracking-tight">Registrar Pagamento</h2>
                <p className="text-sm text-neutral-500 mt-1">OS {formatBudgetNumber(paymentOrder.order_number, paymentOrder.id)} - {paymentOrder.client_name}</p>
              </div>
              <button onClick={() => setShowPaymentModal(false)} className="text-neutral-400 hover:text-neutral-700">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-1">Saldo Devedor Atual</label>
                <input 
                  type="text" 
                  disabled 
                  value={formatBRL(paymentOrder.balance)} 
                  className="w-full p-3 bg-neutral-100 border border-neutral-200 rounded-xl font-bold text-neutral-600"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-1">Valor a Baixar (R$)</label>
                <input 
                  type="number" 
                  step="0.01" 
                  required
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  className="w-full p-3 border border-neutral-200 text-neutral-900 font-bold rounded-xl text-lg focus:ring-emerald-500 focus:border-emerald-500 shadow-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-700 mb-1">Forma de Pagamento</label>
                <select
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="w-full p-3 border border-neutral-200 rounded-xl text-neutral-900 font-medium bg-white shadow-sm"
                >
                  <option value="PIX">PIX</option>
                  <option value="DINHEIRO">Dinheiro Espécie</option>
                  <option value="CARTAO_DEBITO">Cartão de Débito</option>
                  <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                  <option value="BOLETO">Boleto Bancário</option>
                  <option value="TRANSFERENCIA">Transferência Bancária</option>
                </select>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input 
                    type="checkbox"
                    checked={isQuitting}
                    onChange={e => {
                      setIsQuitting(e.target.checked);
                      if (e.target.checked) setPaymentAmount(paymentOrder.balance.toString());
                    }}
                    className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-neutral-700">Quitação total do saldo devedor</span>
                </label>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-neutral-100">
                <button 
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="py-2.5 px-4 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 text-sm"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="py-2.5 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-colors shadow-sm flex items-center gap-2"
                >
                  <DollarSign size={16} /> Confirmar Baixa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
