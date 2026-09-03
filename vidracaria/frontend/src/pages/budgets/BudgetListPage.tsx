import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../../services/api';
import { 
  FileText, Search, Plus, Filter, Calendar, 
  ChevronLeft, ChevronRight, Eye, Edit3, Download, 
  TrendingUp, CheckCircle, Clock, AlertCircle, RefreshCw, XCircle,
  ArrowUpDown, Trash2
} from 'lucide-react';
import { formatCurrency, formatDate, formatBudgetNumber, formatClientCode, translateBudgetStatus } from '../../utils/formatters';
import { budgetService } from '../../services/budgetService';

interface Budget {
  id: string;
  number: number;
  client_id: string;
  client_name: string;
  client_code?: number;
  main_product?: string;
  total: number;
  subtotal: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export const BudgetListPage: React.FC = () => {
  const navigate = useNavigate();

  // State
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [sortField, setSortField] = useState<'created_at' | 'total' | 'number'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // KPIs
  const [summary, setSummary] = useState({
    total_count: 0,
    em_elaboracao_count: 0,
    aprovados_count: 0,
    valor_total_aprovados: 0
  });

  // Batch selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchStatusModal, setBatchStatusModal] = useState(false);
  const [newBatchStatus, setNewBatchStatus] = useState('APROVADO_OS_GERADA');
  const [updatingBatch, setUpdatingBatch] = useState(false);

  const fetchBudgets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let url = `/budgets?page=${page}&limit=20&period=${periodFilter}&sort=${sortField}&order=${sortOrder}`;
      if (searchTerm) url += `&search=${encodeURIComponent(searchTerm)}`;
      if (statusFilter !== 'all') url += `&status=${statusFilter}`;

      const res = await api.get(url);
      const resData = res.data;

      if (resData.data) {
        setBudgets(resData.data || []);
        setTotalPages(resData.meta?.totalPages || 1);
        setTotalCount(resData.meta?.total || 0);
        if (resData.summary) {
          setSummary(resData.summary);
        }
      } else if (Array.isArray(resData)) {
        setBudgets(resData);
        setTotalPages(1);
        setTotalCount(resData.length);
      }
    } catch (err: any) {
      console.error('Erro ao buscar orçamentos:', err);
      setError('Não foi possível carregar a lista de orçamentos.');
    } finally {
      setLoading(false);
    }
  }, [page, searchTerm, statusFilter, periodFilter, sortField, sortOrder]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBudgets();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchBudgets]);

  // Handle batch selection
  const toggleSelectAll = () => {
    if (selectedIds.length === budgets.length && budgets.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(budgets.map(b => b.id));
    }
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBatchStatusSubmit = async () => {
    if (!selectedIds.length) return;
    setUpdatingBatch(true);
    try {
      await api.post('/budgets/batch-status', {
        ids: selectedIds,
        status: newBatchStatus
      });
      setSelectedIds([]);
      setBatchStatusModal(false);
      fetchBudgets();
    } catch (err: any) {
      alert('Erro ao atualizar status em lote: ' + (err.response?.data?.error || err.message));
    } finally {
      setUpdatingBatch(false);
    }
  };

  const handleExportSelectedPDF = () => {
    if (!selectedIds.length) return;
    selectedIds.forEach(id => {
      budgetService.openPdf(id);
    });
  };

  const handleDeleteBudget = async (id: string, num?: number | string) => {
    const formattedNum = num ? `#${String(num).padStart(4, '0')}` : `#${id.substring(0, 6)}`;
    if (!window.confirm(`Tem certeza que deseja excluir o Orçamento ${formattedNum}? Esta ação não pode ser desfeita.`)) {
      return;
    }

    try {
      await budgetService.delete(id);
      alert(`Orçamento ${formattedNum} excluído com sucesso.`);
      fetchBudgets();
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || 'Erro ao excluir orçamento');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'EM_ELABORACAO':
      case 'RASCUNHO':
        return <span className="bg-neutral-100 text-neutral-700 border border-neutral-300 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><Clock size={12}/> Em Elaboração</span>;
      case 'ENVIADO_AGUARDANDO_APROVACAO':
      case 'AGUARDANDO_MEDICAO':
        return <span className="bg-blue-50 text-blue-700 border border-blue-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><Clock size={12}/> {translateBudgetStatus(status)}</span>;
      case 'MEDICAO_REALIZADA':
        return <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><CheckCircle size={12}/> Medição Realizada</span>;
      case 'APROVADO_OS_GERADA':
        return <span className="bg-emerald-700 text-white text-xs px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 shadow-xs"><CheckCircle size={12}/> Aprovado (OS Gerada)</span>;
      case 'RECUSADO':
        return <span className="bg-red-50 text-red-700 border border-red-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><XCircle size={12}/> Recusado</span>;
      case 'EXPIRADO':
        return <span className="bg-amber-50 text-amber-700 border border-amber-200 text-xs px-2.5 py-1 rounded-full font-semibold inline-flex items-center gap-1"><AlertCircle size={12}/> Expirado</span>;
      default:
        return <span className="bg-neutral-100 text-neutral-600 text-xs px-2.5 py-1 rounded-full font-medium">{translateBudgetStatus(status)}</span>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <FileText className="text-primary-600" size={26} />
            Gestão de Orçamentos
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Consulte, filtre e controle todos os orçamentos da vidraçaria.</p>
        </div>

        <Link
          to="/budgets/new"
          className="bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-all flex items-center gap-2 shadow-sm"
        >
          <Plus size={18} /> Novo Orçamento
        </Link>
      </div>

      {/* KPI Cards Topo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
            Total no Período
            <FileText size={16} className="text-neutral-400" />
          </div>
          <p className="text-2xl font-bold text-neutral-900 tracking-tight">{summary.total_count}</p>
          <p className="text-xs text-neutral-400 mt-1">Orçamentos registrados</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
            Em Elaboração
            <Clock size={16} className="text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-600 tracking-tight">{summary.em_elaboracao_count}</p>
          <p className="text-xs text-neutral-400 mt-1">Aguardando definição</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
            Aprovados
            <CheckCircle size={16} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 tracking-tight">{summary.aprovados_count}</p>
          <p className="text-xs text-neutral-400 mt-1">Convertidos em OS</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200 flex flex-col justify-between">
          <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold uppercase tracking-wider mb-2">
            Valor Aprovado
            <TrendingUp size={16} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 tracking-tight">{formatCurrency(summary.valor_total_aprovados)}</p>
          <p className="text-xs text-neutral-400 mt-1">Volume total fechado</p>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white p-4 rounded-xl border border-neutral-200 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Busca por código/número/nome */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-neutral-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por número (#0158), cliente (CLI-0001) ou produto..."
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
              className="pl-10 pr-4 py-2.5 border border-neutral-200 rounded-xl text-sm font-medium text-neutral-900 w-full bg-neutral-50 focus:bg-white focus:ring-primary-500 focus:border-primary-500 transition-all shadow-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Dropdown */}
            <div className="flex items-center gap-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs font-medium text-neutral-700">
              <Filter size={14} className="text-neutral-400" />
              <select
                value={statusFilter}
                onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                className="bg-transparent border-none text-xs font-bold text-neutral-800 focus:outline-none cursor-pointer"
              >
                <option value="all">Todos os Status</option>
                <option value="EM_ELABORACAO">Em Elaboração</option>
                <option value="ENVIADO_AGUARDANDO_APROVACAO">Aguardando Aprovação</option>
                <option value="MEDICAO_REALIZADA">Medição Realizada</option>
                <option value="APROVADO_OS_GERADA">Aprovado (OS Gerada)</option>
                <option value="RECUSADO">Recusado</option>
                <option value="EXPIRADO">Expirado</option>
              </select>
            </div>

            {/* Período Dropdown */}
            <div className="flex items-center gap-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs font-medium text-neutral-700">
              <Calendar size={14} className="text-neutral-400" />
              <select
                value={periodFilter}
                onChange={e => { setPeriodFilter(e.target.value); setPage(1); }}
                className="bg-transparent border-none text-xs font-bold text-neutral-800 focus:outline-none cursor-pointer"
              >
                <option value="all">Todos os Períodos</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
                <option value="90d">Últimos 90 dias</option>
                <option value="12m">Últimos 12 meses</option>
              </select>
            </div>

            {/* Ordenação */}
            <div className="flex items-center gap-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 text-xs font-medium text-neutral-700">
              <ArrowUpDown size={14} className="text-neutral-400" />
              <select
                value={`${sortField}-${sortOrder}`}
                onChange={e => {
                  const [f, o] = e.target.value.split('-') as [any, any];
                  setSortField(f);
                  setSortOrder(o);
                }}
                className="bg-transparent border-none text-xs font-bold text-neutral-800 focus:outline-none cursor-pointer"
              >
                <option value="created_at-desc">Mais Recentes</option>
                <option value="created_at-asc">Mais Antigos</option>
                <option value="total-desc">Maior Valor</option>
                <option value="total-asc">Menor Valor</option>
                <option value="number-desc">Número (Decrescente)</option>
                <option value="number-asc">Número (Crescente)</option>
              </select>
            </div>

            <button
              onClick={() => { setSearchTerm(''); setStatusFilter('all'); setPeriodFilter('all'); setPage(1); }}
              className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors text-xs font-medium"
              title="Limpar Filtros"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {/* Barra de Ações em Lote */}
        {selectedIds.length > 0 && (
          <div className="bg-primary-50 border border-primary-200 rounded-xl p-3 flex flex-wrap justify-between items-center gap-2 animate-in fade-in">
            <span className="text-xs font-bold text-primary-800">
              {selectedIds.length} orçamento(s) selecionado(s)
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setBatchStatusModal(true)}
                className="px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg text-xs transition-colors shadow-xs"
              >
                Alterar Status em Lote
              </button>
              <button
                onClick={handleExportSelectedPDF}
                className="px-3 py-1.5 bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-50 font-semibold rounded-lg text-xs transition-colors"
              >
                Abrir PDFs
              </button>
              <button
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1.5 text-xs text-neutral-500 hover:text-neutral-800"
              >
                Desmarcar todos
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Tabela de Orçamentos (Desktop) & Cards (Mobile) */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-neutral-400 font-medium space-y-3">
            <div className="w-8 h-8 border-3 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
            <p className="text-sm text-neutral-500 font-semibold">Carregando orçamentos...</p>
          </div>
        ) : error ? (
          <div className="p-12 text-center text-red-500 font-medium">{error}</div>
        ) : budgets.length === 0 ? (
          <div className="p-12 text-center text-neutral-500 space-y-4">
            <FileText size={42} className="mx-auto text-neutral-300" />
            <div>
              <h3 className="text-base font-bold text-neutral-800">Nenhum orçamento encontrado</h3>
              <p className="text-sm text-neutral-400 mt-1">Ajuste os filtros ou crie um novo orçamento para começar.</p>
            </div>
            <Link
              to="/budgets/new"
              className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2 rounded-xl text-sm transition-colors shadow-sm"
            >
              <Plus size={16} /> Criar Primeiro Orçamento
            </Link>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                    <th className="p-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.length === budgets.length && budgets.length > 0}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 text-primary-600 rounded cursor-pointer"
                      />
                    </th>
                    <th className="px-4 py-3.5">Número</th>
                    <th className="px-4 py-3.5">Data</th>
                    <th className="px-4 py-3.5">Cliente</th>
                    <th className="px-4 py-3.5">Produto Principal</th>
                    <th className="px-4 py-3.5 text-right">Valor Total</th>
                    <th className="px-4 py-3.5 text-center">Status</th>
                    <th className="px-4 py-3.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {budgets.map(b => {
                    const isSelected = selectedIds.includes(b.id);
                    return (
                      <tr 
                        key={b.id} 
                        className={`hover:bg-neutral-50/80 transition-colors ${isSelected ? 'bg-primary-50/40' : 'bg-white'}`}
                      >
                        <td className="p-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectId(b.id)}
                            className="w-4 h-4 text-primary-600 rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-4 py-3.5 font-bold text-neutral-900 whitespace-nowrap">
                          {formatBudgetNumber(b.number, b.id)}
                        </td>
                        <td className="px-4 py-3.5 text-neutral-600 whitespace-nowrap text-xs">
                          {formatDate(b.created_at)}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-neutral-900">
                          <span className="font-bold text-xs text-primary-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-100 mr-2">
                            {formatClientCode(b.client_code, b.client_id)}
                          </span>
                          {b.client_name}
                        </td>
                        <td className="px-4 py-3.5 text-neutral-600 max-w-xs truncate text-xs">
                          {b.main_product || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-neutral-900 whitespace-nowrap">
                          {formatCurrency(b.total)}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          {getStatusBadge(b.status)}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => navigate(`/budgets/${b.id}`)}
                              className="p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
                              title="Ver Detalhes"
                            >
                              <Eye size={16} />
                            </button>
                            {b.status === 'EM_ELABORACAO' && (
                              <button
                                onClick={() => navigate(`/budgets/${b.id}/edit`)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Editar Orçamento"
                              >
                                <Edit3 size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => budgetService.openPdf(b.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Visualizar Proposta em PDF"
                            >
                              <Download size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteBudget(b.id, b.number)}
                              className="p-1.5 text-red-700 hover:bg-red-100 rounded-lg transition-colors"
                              title="Excluir Orçamento"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="block md:hidden divide-y divide-neutral-100">
              {budgets.map(b => {
                const isSelected = selectedIds.includes(b.id);
                return (
                  <div key={b.id} className={`p-4 space-y-3 ${isSelected ? 'bg-primary-50/40' : 'bg-white'}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectId(b.id)}
                          className="w-4 h-4 text-primary-600 rounded"
                        />
                        <span className="font-bold text-neutral-900 text-base">
                          {formatBudgetNumber(b.number, b.id)}
                        </span>
                      </div>
                      {getStatusBadge(b.status)}
                    </div>

                    <div>
                      <p className="text-xs font-bold text-primary-700">
                        {formatClientCode(b.client_code, b.client_id)}
                      </p>
                      <p className="text-sm font-semibold text-neutral-900">{b.client_name}</p>
                      {b.main_product && (
                        <p className="text-xs text-neutral-500 mt-1 line-clamp-1">{b.main_product}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                      <div>
                        <p className="text-[10px] text-neutral-400 uppercase font-semibold">Valor Total</p>
                        <p className="text-base font-bold text-neutral-900">{formatCurrency(b.total)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => navigate(`/budgets/${b.id}`)}
                          className="px-3 py-1.5 bg-neutral-100 text-neutral-700 font-semibold text-xs rounded-lg flex items-center gap-1"
                        >
                          <Eye size={14} /> Ver
                        </button>
                        <button
                          onClick={() => budgetService.openPdf(b.id)}
                          className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 font-semibold text-xs rounded-lg flex items-center gap-1"
                        >
                          <Download size={14} /> PDF
                        </button>
                        <button
                          onClick={() => handleDeleteBudget(b.id, b.number)}
                          className="px-2.5 py-1.5 bg-red-100 text-red-700 font-semibold text-xs rounded-lg flex items-center gap-1 hover:bg-red-200"
                          title="Excluir Orçamento"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Paginação Footer */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row justify-between items-center gap-3">
                <p className="text-xs font-medium text-neutral-600">
                  Exibindo página <strong className="text-neutral-900">{page}</strong> de <strong className="text-neutral-900">{totalPages}</strong> ({totalCount} orçamentos)
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-2 border border-neutral-200 rounded-lg text-neutral-600 bg-white hover:bg-neutral-50 disabled:opacity-40 transition-colors shadow-xs"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="p-2 border border-neutral-200 rounded-lg text-neutral-600 bg-white hover:bg-neutral-50 disabled:opacity-40 transition-colors shadow-xs"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal Alterar Status em Lote */}
      {batchStatusModal && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto p-6 space-y-4 animate-in fade-in">
            <h3 className="text-lg font-bold text-neutral-900">Alterar Status em Lote</h3>
            <p className="text-sm text-neutral-600">
              Selecione o novo status para os {selectedIds.length} orçamento(s) selecionado(s):
            </p>

            <select
              value={newBatchStatus}
              onChange={e => setNewBatchStatus(e.target.value)}
              className="w-full p-3 border border-neutral-200 rounded-xl text-sm font-semibold text-neutral-900 bg-white min-h-[44px]"
            >
              <option value="EM_ELABORACAO">Em Elaboração</option>
              <option value="ENVIADO_AGUARDANDO_APROVACAO">Aguardando Aprovação</option>
              <option value="MEDICAO_REALIZADA">Medição Realizada</option>
              <option value="APROVADO_OS_GERADA">Aprovado (OS Gerada)</option>
              <option value="RECUSADO">Recusado</option>
              <option value="EXPIRADO">Expirado</option>
            </select>

            <div className="pt-3 flex justify-end gap-3 border-t border-neutral-100">
              <button
                onClick={() => setBatchStatusModal(false)}
                className="px-4 py-2.5 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 text-sm min-h-[44px]"
              >
                Cancelar
              </button>
              <button
                onClick={handleBatchStatusSubmit}
                disabled={updatingBatch}
                className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-sm transition-colors shadow-sm flex items-center gap-2"
              >
                {updatingBatch ? 'Atualizando...' : 'Confirmar Alteração'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
