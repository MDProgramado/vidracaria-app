import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { formatCurrency, formatDate, formatBudgetNumber } from '../../utils/formatters';
import { 
  BarChart3, TrendingDown, TrendingUp, ShoppingBag, AlertTriangle, 
  CheckCircle2, Search, ChevronDown, ChevronUp, ExternalLink, 
  Settings, ArrowUpDown, Info, Tag, FileSpreadsheet
} from 'lucide-react';

interface RecentBudget {
  budget_id: string;
  number: number | string;
  client_name: string;
  date: string;
  price: number;
}

interface PricingInsightItem {
  product_id?: string | null;
  product_name: string;
  category: string;
  total_budgets: number;
  avg_price: number;
  min_price: number;
  max_price: number;
  table_price: number;
  variance_pct: number;
  trend: 'BELOW_TABLE' | 'ABOVE_TABLE' | 'NEAR_TABLE' | 'EXACT_TABLE';
  recent_budgets?: RecentBudget[];
}

interface PricingInsightsSummary {
  most_sold?: { name: string; count: number };
  highest_variance?: { name: string; variance_pct: number };
  most_stable?: { name: string; variance_pct: number };
}

interface PricingInsightsData {
  summary: PricingInsightsSummary;
  items: PricingInsightItem[];
}

export const PricingInsightsPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<PricingInsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  
  // Table Sorting State
  const [sortField, setSortField] = useState<'product_name' | 'total_budgets' | 'avg_price' | 'table_price' | 'variance_pct'>('total_budgets');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Expanded Row State
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const fetchInsights = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/dashboard/pricing-insights?period=${period}`);
      setData(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Erro ao carregar análise de preços');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInsights();
  }, [period]);

  // Filtered & Sorted Items
  const processedItems = useMemo(() => {
    if (!data?.items) return [];

    let filtered = data.items.filter(item => 
      item.product_name.toLowerCase().includes(search.toLowerCase()) ||
      item.category.toLowerCase().includes(search.toLowerCase())
    );

    return filtered.sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];

      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, search, sortField, sortOrder]);

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const getStatusBadge = (trend: PricingInsightItem['trend'], variance: number) => {
    if (trend === 'BELOW_TABLE' || variance <= -10) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-md bg-red-50 text-red-700 border border-red-200">
          <TrendingDown size={14} className="text-red-600" />
          Abaixo da Tabela ({variance}%)
        </span>
      );
    }
    if (trend === 'ABOVE_TABLE' || variance >= 10) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
          <TrendingUp size={14} className="text-emerald-600" />
          Acima da Tabela (+{variance}%)
        </span>
      );
    }
    if (variance === 0) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
          <CheckCircle2 size={14} className="text-emerald-600" />
          Exatamente na Tabela
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
        <Tag size={14} className="text-amber-600" />
        Próximo da Tabela ({variance > 0 ? `+${variance}` : variance}%)
      </span>
    );
  };

  const exportExcel = async () => {
    try {
      const response = await api.get(`/dashboard/pricing-insights/excel?period=${period}`, {
        responseType: 'blob'
      });
      const url = URL.createObjectURL(new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `precos_praticados_${new Date().toISOString().slice(0, 10)}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      alert('Erro ao exportar Excel: ' + (err.response?.data?.error || err.message));
    }
  };

  if (loading && !data) {
    return (
      <div className="h-full w-full flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-t-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      
      {/* HEADER TOP BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-neutral-200">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2.5">
            <BarChart3 className="text-primary-600" size={26} />
            Painel de Preços Praticados
          </h1>
          <p className="text-neutral-500 text-sm mt-1">
            Compare o preço real cobrado nos orçamentos aprovados com a tabela de preços oficial para identificar margens.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Period Filter */}
          <select
            value={period}
            onChange={e => setPeriod(e.target.value)}
            className="px-4 py-2.5 bg-neutral-50 border border-neutral-200 text-neutral-800 text-sm font-semibold rounded-xl focus:ring-primary-500 focus:border-primary-500 shadow-sm"
          >
            <option value="all">Todos os Períodos</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="90d">Últimos 90 dias</option>
            <option value="12m">Últimos 12 meses</option>
          </select>

          {/* Excel Button (.xlsx with colors and styles) */}
          <button
            onClick={exportExcel}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm transition-colors"
            title="Baixar planilha estilizada com cores no Excel (.xlsx)"
          >
            <FileSpreadsheet size={18} />
            Exportar Excel (.xlsx)
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl font-medium text-sm flex items-center gap-2">
          <AlertTriangle size={18} /> {error}
        </div>
      )}

      {/* QUICK INSIGHTS SUMMARY (3 CARDS) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Produto Mais Vendido */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-200 space-y-2">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs font-bold uppercase tracking-wider">Produto Mais Vendido</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <ShoppingBag size={18} />
            </div>
          </div>
          <p className="text-lg font-bold text-neutral-900 truncate">
            {data?.summary?.most_sold?.name || 'Nenhum orçamento'}
          </p>
          <p className="text-xs text-neutral-500 font-medium">
            {data?.summary?.most_sold?.count ? `${data.summary.most_sold.count} orçamentos aprovados` : 'Sem registros no período'}
          </p>
        </div>

        {/* Card 2: Maior Variação de Preço */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-200 space-y-2">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs font-bold uppercase tracking-wider">Maior Desconto / Variação</span>
            <div className="p-2 bg-red-50 text-red-600 rounded-lg">
              <AlertTriangle size={18} />
            </div>
          </div>
          <p className="text-lg font-bold text-neutral-900 truncate">
            {data?.summary?.highest_variance?.name || 'Sem distorções'}
          </p>
          <p className="text-xs font-bold text-red-600">
            {data?.summary?.highest_variance
              ? `${data.summary.highest_variance.variance_pct}% vs Tabela`
              : 'Sem registros'}
          </p>
        </div>

        {/* Card 3: Preço Mais Estável */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-200 space-y-2">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs font-bold uppercase tracking-wider">Preço Mais Alinhado</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <p className="text-lg font-bold text-neutral-900 truncate">
            {data?.summary?.most_stable?.name || 'Nenhum produto'}
          </p>
          <p className="text-xs font-bold text-emerald-600">
            {data?.summary?.most_stable
              ? `${data.summary.most_stable.variance_pct > 0 ? '+' : ''}${data.summary.most_stable.variance_pct}% vs Tabela`
              : 'Sem registros'}
          </p>
        </div>
      </div>

      {/* SEARCH BAR & TABLE SECTION */}
      <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
        
        {/* Search Bar */}
        <div className="p-4 sm:p-6 border-b border-neutral-100 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por nome do produto ou categoria..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 text-sm rounded-xl text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
            />
          </div>

          <div className="text-xs font-medium text-neutral-500 self-end sm:self-auto">
            Exibindo <strong>{processedItems.length}</strong> produtos analisados
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-500 uppercase tracking-wider select-none">
                <th 
                  onClick={() => handleSort('product_name')}
                  className="px-6 py-4 cursor-pointer hover:bg-neutral-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    Produto / Categoria
                    <ArrowUpDown size={13} className="text-neutral-400" />
                  </div>
                </th>
                <th 
                  onClick={() => handleSort('total_budgets')}
                  className="px-6 py-4 text-center cursor-pointer hover:bg-neutral-100 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    Orçamentos
                    <ArrowUpDown size={13} className="text-neutral-400" />
                  </div>
                </th>
                <th 
                  onClick={() => handleSort('avg_price')}
                  className="px-6 py-4 text-right cursor-pointer hover:bg-neutral-100 transition-colors"
                >
                  <div className="flex items-center justify-end gap-1">
                    Preço Médio Praticado
                    <ArrowUpDown size={13} className="text-neutral-400" />
                  </div>
                </th>
                <th 
                  onClick={() => handleSort('table_price')}
                  className="px-6 py-4 text-right cursor-pointer hover:bg-neutral-100 transition-colors"
                >
                  <div className="flex items-center justify-end gap-1">
                    Preço Tabela
                    <ArrowUpDown size={13} className="text-neutral-400" />
                  </div>
                </th>
                <th 
                  onClick={() => handleSort('variance_pct')}
                  className="px-6 py-4 text-center cursor-pointer hover:bg-neutral-100 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    Variação vs Tabela
                    <ArrowUpDown size={13} className="text-neutral-400" />
                  </div>
                </th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-center">Ações</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-neutral-100 text-sm">
              {processedItems.map(item => {
                const isExpanded = expandedRow === item.product_name;
                const needAdjustment = Math.abs(item.variance_pct) >= 10;

                return (
                  <React.Fragment key={item.product_name}>
                    <tr 
                      onClick={() => setExpandedRow(isExpanded ? null : item.product_name)}
                      className={`hover:bg-blue-50/40 transition-colors cursor-pointer ${isExpanded ? 'bg-blue-50/50' : 'bg-white'}`}
                    >
                      <td className="px-6 py-4">
                        <div className="font-bold text-neutral-900">{item.product_name}</div>
                        <span className="text-xs text-neutral-500 uppercase tracking-wider font-semibold bg-neutral-100 px-2 py-0.5 rounded">
                          {item.category}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-center font-semibold text-neutral-700">
                        {item.total_budgets}x
                      </td>

                      <td className="px-6 py-4 text-right font-bold text-neutral-900">
                        {formatCurrency(item.avg_price)}
                      </td>

                      <td className="px-6 py-4 text-right text-neutral-600 font-medium">
                        {formatCurrency(item.table_price)}
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className={`font-bold ${item.variance_pct < 0 ? 'text-red-600' : (item.variance_pct > 0 ? 'text-emerald-600' : 'text-neutral-700')}`}>
                          {item.variance_pct > 0 ? `+${item.variance_pct}%` : `${item.variance_pct}%`}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        {getStatusBadge(item.trend, item.variance_pct)}
                      </td>

                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2" onClick={e => e.stopPropagation()}>
                          {needAdjustment && (
                            <button
                              onClick={() => navigate('/config/company')}
                              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors shadow-sm"
                              title="Ajustar preço de tabela em configurações"
                            >
                              <Settings size={13} />
                              Ajustar Preço
                            </button>
                          )}
                          <button
                            onClick={() => setExpandedRow(isExpanded ? null : item.product_name)}
                            className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-md hover:bg-neutral-100 transition-colors"
                          >
                            {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* EXPANDED ROW DETAILS */}
                    {isExpanded && (
                      <tr className="bg-slate-50/70 border-b border-neutral-200">
                        <td colSpan={7} className="p-6">
                          <div className="bg-white rounded-xl border border-neutral-200 p-5 shadow-sm space-y-5">
                            
                            {/* Visual Min / Avg / Max Bar */}
                            <div>
                              <h4 className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-3">
                                Amplitude de Preços Praticados
                              </h4>
                              <div className="grid grid-cols-3 gap-4 text-center">
                                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                                  <span className="text-[10px] font-bold text-neutral-400 uppercase block">Menor Valor Cobrado</span>
                                  <span className="text-sm font-bold text-neutral-800">{formatCurrency(item.min_price)}</span>
                                </div>
                                <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                                  <span className="text-[10px] font-bold text-blue-600 uppercase block">Média Real Cobrada</span>
                                  <span className="text-sm font-bold text-blue-900">{formatCurrency(item.avg_price)}</span>
                                </div>
                                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                                  <span className="text-[10px] font-bold text-neutral-400 uppercase block">Maior Valor Cobrado</span>
                                  <span className="text-sm font-bold text-neutral-800">{formatCurrency(item.max_price)}</span>
                                </div>
                              </div>
                            </div>

                            {/* Recent Budgets Table */}
                            <div>
                              <h4 className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-3">
                                Últimos Orçamentos Aprovados Contendo Este Produto
                              </h4>
                              {(!item.recent_budgets || item.recent_budgets.length === 0) ? (
                                <p className="text-xs text-neutral-400 font-medium">Sem registros detalhados disponíveis.</p>
                              ) : (
                                <div className="border border-neutral-200 rounded-lg overflow-hidden">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                                      <tr>
                                        <th className="px-4 py-2.5">Orçamento</th>
                                        <th className="px-4 py-2.5">Cliente</th>
                                        <th className="px-4 py-2.5">Data</th>
                                        <th className="px-4 py-2.5 text-right">Valor do Item</th>
                                        <th className="px-4 py-2.5 text-center">Ação</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-100">
                                      {item.recent_budgets.map((b, idx) => (
                                        <tr key={idx} className="hover:bg-neutral-50">
                                          <td className="px-4 py-2 font-bold text-neutral-900">
                                            {formatBudgetNumber(b.number, b.budget_id)}
                                          </td>
                                          <td className="px-4 py-2 text-neutral-700 font-medium">{b.client_name}</td>
                                          <td className="px-4 py-2 text-neutral-500">{formatDate(b.date)}</td>
                                          <td className="px-4 py-2 text-right font-bold text-neutral-900">{formatCurrency(b.price)}</td>
                                          <td className="px-4 py-2 text-center">
                                            <button
                                              onClick={() => navigate(`/budgets/${b.budget_id}`)}
                                              className="text-primary-600 hover:text-primary-700 font-semibold flex items-center justify-center gap-1 mx-auto"
                                            >
                                              <ExternalLink size={12} /> Ver
                                            </button>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>

                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {processedItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-neutral-400 font-medium bg-neutral-50/50">
                    Nenhum produto praticado encontrado no período selecionado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards View */}
        <div className="md:hidden p-4 space-y-4 bg-neutral-50/30">
          {processedItems.map(item => {
            const needAdjustment = Math.abs(item.variance_pct) >= 10;
            return (
              <div 
                key={item.product_name}
                className="bg-white border border-neutral-200 rounded-xl p-4 shadow-sm space-y-3"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-neutral-900 text-sm">{item.product_name}</h3>
                    <span className="text-[10px] text-neutral-500 font-semibold uppercase tracking-wider bg-neutral-100 px-1.5 py-0.5 rounded">
                      {item.category}
                    </span>
                  </div>
                  {getStatusBadge(item.trend, item.variance_pct)}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs border-y border-neutral-100 py-3">
                  <div>
                    <span className="text-neutral-400 block text-[10px] uppercase font-bold">Média Real</span>
                    <span className="font-bold text-neutral-900">{formatCurrency(item.avg_price)}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px] uppercase font-bold">Tabela Oficial</span>
                    <span className="font-medium text-neutral-600">{formatCurrency(item.table_price)}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-neutral-500 font-medium">Orçamentos: <strong>{item.total_budgets}x</strong></span>
                  {needAdjustment && (
                    <button
                      onClick={() => navigate('/config/company')}
                      className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <Settings size={12} /> Ajustar Preço
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

      </div>

      {/* LEGENDA EXPLICATIVA DO STATUS */}
      <div className="bg-white rounded-2xl p-6 border border-neutral-200 shadow-sm space-y-3">
        <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-wider flex items-center gap-2">
          <Info size={16} className="text-neutral-400" />
          Legenda de Status e Variação de Preços
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs font-medium">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0"></span>
            <span><strong>🟢 Acima da Tabela (+10% ou mais):</strong> Margem excelente praticada.</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-amber-500 shrink-0"></span>
            <span><strong>🟡 Próximo da Tabela (±10%):</strong> Preço dentro da margem esperada.</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500 shrink-0"></span>
            <span><strong>🔴 Abaixo da Tabela (-10% ou menos):</strong> Desconto elevado / requer atenção.</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-700 shrink-0"></span>
            <span><strong>✅ Exatamente na Tabela:</strong> Sem variação em relação ao preço de tabela.</span>
          </div>
        </div>
      </div>

    </div>
  );
};
