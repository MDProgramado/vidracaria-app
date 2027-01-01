import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { AcessosDoSuporte } from '../../components/dashboard/AcessosDoSuporte';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { DollarSign, CheckCircle, TrendingUp, AlertTriangle } from 'lucide-react';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

const periodTitles: Record<string, string> = {
  '7d': 'Receita (Últimos 7 Dias)',
  '30d': 'Receita (Últimos 30 Dias)',
  '90d': 'Receita (Últimos 90 Dias)',
  '12m': 'Receita Mensal (12 Meses)',
  'all': 'Receita (Todo o Período)'
};

export function DashboardPage() {
  const [period, setPeriod] = useState('30d');
  
  const [summary, setSummary] = useState<any>(null);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [payments, setPayments] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData(period);
  }, [period]);

  const fetchData = async (periodParam: string) => {
    setLoading(true);
    try {
      const [summaryRes, revRes, prodRes, payRes] = await Promise.all([
        api.get(`/dashboard/summary?period=${periodParam}`),
        api.get(`/dashboard/revenue-chart?period=${periodParam}`),
        api.get(`/dashboard/top-products?period=${periodParam}`),
        api.get(`/dashboard/pending-payments?period=${periodParam}`)
      ]);

      setSummary(summaryRes.data);
      setRevenueData(revRes.data);
      setTopProducts(prodRes.data);
      setPayments(payRes.data);
    } catch (error) {
      console.error('Erro ao carregar dashboard', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  if (loading) {
    return (
      <div className="h-full w-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <AcessosDoSuporte />

      {/* Cabeçalho e Filtro */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Visão Geral</h1>
          <p className="text-sm text-neutral-500 mt-1">Acompanhe os principais indicadores da vidraçaria.</p>
        </div>
        <div className="relative">
          <select 
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="appearance-none bg-white border border-neutral-200 text-neutral-700 text-sm rounded-lg pl-4 pr-10 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 shadow-sm transition-all cursor-pointer"
          >
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="90d">Últimos 3 Meses</option>
            <option value="12m">Último Ano</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-neutral-500">
            <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
            </svg>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 hover:shadow-md transition-shadow duration-200">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-neutral-500">Faturamento</h3>
            <div className="bg-primary-50 p-2 rounded-lg text-primary-600">
              <DollarSign size={18} />
            </div>
          </div>
          <p className="text-2xl font-semibold text-neutral-900">{formatCurrency(summary?.revenue || 0)}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 hover:shadow-md transition-shadow duration-200">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-neutral-500">Lucro Projetado</h3>
            <div className="bg-success/10 p-2 rounded-lg text-success">
              <TrendingUp size={18} />
            </div>
          </div>
          <p className="text-2xl font-semibold text-neutral-900">{formatCurrency(summary?.profit || 0)}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 hover:shadow-md transition-shadow duration-200">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-neutral-500">OS Concluídas</h3>
            <div className="bg-indigo-50 p-2 rounded-lg text-indigo-600">
              <CheckCircle size={18} />
            </div>
          </div>
          <p className="text-2xl font-semibold text-neutral-900">{summary?.totalOS || 0}</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5 hover:shadow-md transition-shadow duration-200">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-neutral-500">Ticket Médio</h3>
            <div className="bg-warning/10 p-2 rounded-lg text-warning">
              <DollarSign size={18} />
            </div>
          </div>
          <p className="text-2xl font-semibold text-neutral-900">{formatCurrency(summary?.averageTicket || 0)}</p>
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Gráfico de Barras: Receita */}
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-4 sm:p-6 lg:col-span-2">
          <h2 className="text-base font-semibold text-neutral-900 mb-6">
            {periodTitles[period] || 'Receita'}
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData} margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E5E5" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#737373', fontSize: 11 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#737373', fontSize: 11 }} tickFormatter={(value) => `R$${value/1000}k`} />
                <RechartsTooltip 
                  formatter={(value: any) => [formatCurrency(Number(value)), 'Receita']}
                  cursor={{fill: '#F5F5F5'}}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E5E5', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="value" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico de Pizza: Produtos */}
        <div className="min-w-0 bg-white rounded-xl shadow-sm border border-neutral-200 p-4 sm:p-6">
          <h2 className="text-base font-semibold text-neutral-900 mb-6">Top 5 Produtos</h2>
          <div className="h-80 sm:h-72 relative">
            {topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={topProducts}
                    cx="50%"
                    cy="40%"
                    innerRadius={55}
                    outerRadius={75}
                    paddingAngle={2}
                    dataKey="value"
                    stroke="none"
                  >
                    {topProducts.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    formatter={(value: any) => formatCurrency(Number(value))}
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E5E5E5', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
               <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-400">Nenhum dado no período</div>
            )}
          </div>
        </div>
      </div>

      {/* Alertas Financeiros */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        <div className="p-5 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/50">
          <h2 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
            <AlertTriangle className="text-danger" size={18} />
            Atenção Financeira
          </h2>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-neutral-100 border-b border-neutral-100">
          <div className="p-5 flex flex-col items-center justify-center">
            <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">A Vencer (7 dias)</p>
            <p className="text-xl font-semibold text-neutral-900">{formatCurrency(payments?.dueSoon || 0)}</p>
          </div>
          <div className="p-5 flex flex-col items-center justify-center">
            <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">Inadimplente</p>
            <p className="text-xl font-semibold text-danger">{formatCurrency(payments?.overdueTotal || 0)}</p>
          </div>
          <div className="p-5 flex flex-col items-center justify-center">
            <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-1">A Receber Total</p>
            <p className="text-xl font-semibold text-neutral-900">{formatCurrency(payments?.totalPending || 0)}</p>
          </div>
        </div>
        
        {payments?.overdueList && payments.overdueList.length > 0 ? (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-neutral-50/50 border-b border-neutral-200">
                    <th className="px-5 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider">Descrição</th>
                    <th className="px-5 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider">Vencimento</th>
                    <th className="px-5 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 text-sm">
                  {payments.overdueList.map((item: any) => (
                    <tr key={item.id} className="hover:bg-neutral-50 transition-colors">
                      <td className="px-5 py-3 text-neutral-800 font-medium">{item.description}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-50 text-red-700 border border-red-100">
                          {new Date(item.due_date).toLocaleDateString('pt-BR')}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-medium text-neutral-900">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="block md:hidden divide-y divide-neutral-100">
              {payments.overdueList.map((item: any) => (
                <div key={item.id} className="p-4 space-y-2 bg-white">
                  <div className="flex justify-between items-start">
                    <span className="font-bold text-neutral-900 text-sm">{item.description}</span>
                    <span className="text-base font-bold text-red-600">{formatCurrency(item.amount)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-neutral-500">Vencimento:</span>
                    <span className="font-bold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-100">
                      {new Date(item.due_date).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-sm text-neutral-400">Nenhuma parcela atrasada identificada.</div>
        )}
      </div>

    </div>
  );
}
