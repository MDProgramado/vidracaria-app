import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
} from 'recharts';
import { Bot, ThumbsUp, TrendingDown, RefreshCw, Inbox, Shield } from 'lucide-react';

interface AiPerformance {
  total_interacoes: number;
  taxa_aceitacao: number;
  erro_medio_geral: number;
  erro_medio_por_produto: Array<{
    chave: string;
    descricao: string;
    erroMedio: number;
    vezes: number;
  }>;
  por_feedback: Record<string, number>;
  confianca_media: string;
}

const confidenceLabels: Record<string, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

const confidenceColors: Record<string, string> = {
  high: 'bg-emerald-100 text-emerald-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-red-100 text-red-700',
};

export const AiPerformancePage: React.FC = () => {
  const [data, setData] = useState<AiPerformance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await api.get('/ai/performance');
      setData(res.data as AiPerformance);
      setError(null);
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Erro ao carregar desempenho da IA');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const chartData = (data?.erro_medio_por_produto || []).map((p) => ({
    produto: p.descricao || p.chave,
    'Erro médio (%)': p.erroMedio,
    Sugestões: p.vezes,
  }));

  const cards = [
    {
      label: 'Total de Interações',
      value: data ? String(data.total_interacoes) : '—',
      icon: Inbox,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Taxa de Aceitação',
      value: data ? `${data.taxa_aceitacao}%` : '—',
      icon: ThumbsUp,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Erro Médio Geral',
      value: data ? `${data.erro_medio_geral}%` : '—',
      icon: TrendingDown,
      color: 'text-orange-600 bg-orange-50',
    },
    {
      label: 'Confiança Média',
      value: data ? confidenceLabels[data.confianca_media] || data.confianca_media : '—',
      icon: Shield,
      color: 'text-violet-600 bg-violet-50',
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-100 text-primary-600 flex items-center justify-center">
            <Bot size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-900">🤖 Desempenho da IA</h2>
            <p className="text-sm text-neutral-500">
              Como minhas sugestões de preço estão evoluindo com seu feedback.
            </p>
          </div>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-neutral-900 bg-white border border-neutral-200 rounded-lg px-3 py-2 transition-colors"
        >
          <RefreshCw size={16} />
          Atualizar
        </button>
      </div>

      {loading && !data && (
        <div className="flex h-48 items-center justify-center text-neutral-400">
          Carregando desempenho da IA...
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((c) => (
              <div key={c.label} className="bg-white rounded-xl border border-neutral-200 p-5 shadow-sm">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${c.color} mb-3`}>
                  <c.icon size={20} />
                </div>
                <p className="text-2xl font-bold text-neutral-900">{c.value}</p>
                <p className="text-xs text-neutral-500 mt-0.5">{c.label}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-neutral-200 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-neutral-800 mb-1">
              Evolução do erro médio por produto
            </h3>
            <p className="text-xs text-neutral-500 mb-4">
              Barras: nº de vezes sugerido · Linha: erro médio (%) — valores negativos indicam que a IA tende a sugerir acima do aceito.
            </p>
            {chartData.length === 0 ? (
              <div className="text-center text-sm text-neutral-400 py-10">
                Sem feedback suficiente ainda. Ajuste ou aceite sugestões para alimentar o aprendizado.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="produto" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
                  <RechartsTooltip />
                  <Bar yAxisId="left" dataKey="Sugestões" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" dataKey="Erro médio (%)" stroke="#F59E0B" strokeWidth={2} dot={{ r: 4 }} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-white rounded-xl border border-neutral-200 p-5 shadow-sm overflow-hidden">
            <h3 className="text-sm font-bold text-neutral-800 mb-4">Erro médio por tipo de produto</h3>
            {data.erro_medio_por_produto.length === 0 ? (
              <div className="text-center text-sm text-neutral-400 py-8">
                Nenhum produto com aprendizado registrado ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-neutral-500 uppercase tracking-wide border-b border-neutral-200">
                      <th className="pb-2 pr-4">Produto</th>
                      <th className="pb-2 pr-4">Vezes sugerido</th>
                      <th className="pb-2 pr-4">Erro médio</th>
                      <th className="pb-2">Confiança média</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.erro_medio_por_produto.map((p) => {
                      const erro = Number(p.erroMedio || 0);
                      const color = erro < 0 ? 'text-red-600' : erro > 0 ? 'text-emerald-600' : 'text-neutral-600';
                      return (
                        <tr key={p.chave} className="border-b border-neutral-100 last:border-0">
                          <td className="py-3 pr-4 font-medium text-neutral-800">{p.descricao || p.chave}</td>
                          <td className="py-3 pr-4 text-neutral-600">{p.vezes}</td>
                          <td className={`py-3 pr-4 font-semibold ${color}`}>
                            {erro > 0 ? '+' : ''}{erro}%
                          </td>
                          <td className="py-3">
                            <span className={`inline-block text-[11px] font-bold uppercase px-2 py-0.5 rounded-full ${confidenceColors[data.confianca_media] || 'bg-neutral-100 text-neutral-600'}`}>
                              {confidenceLabels[data.confianca_media] || data.confianca_media}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-blue-50 border border-blue-200 text-blue-800 rounded-xl p-4 text-xs leading-relaxed">
            <strong>Como funciona:</strong> cada vez que você aceita, ajusta ou rejeita um preço
            sugerido, a IA registra o desvio. Com ~10–20 interações, ela passa a calibrar as
            sugestões automaticamente usando o erro médio por tipo de produto. A revisão humana
            continua sempre sendo o passo final.
          </div>
        </>
      )}
    </div>
  );
};

export default AiPerformancePage;