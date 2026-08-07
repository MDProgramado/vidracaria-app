import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Activity, RefreshCw, Server, Database, Cloud, ShieldAlert } from 'lucide-react';

interface HealthCheck {
  status: string;
  response_ms?: number;
  last_run?: string;
  error?: string;
}

interface HealthResponse {
  status: string;
  timestamp: string;
  uptime_seconds: number;
  version: string;
  checks: {
    database: HealthCheck;
    redis: HealthCheck;
    storage: HealthCheck;
    last_backup: HealthCheck;
  };
}

interface MetricsResponse {
  uptime_seconds: number;
  requests_last_5m: number;
  rpm: number;
  error_rate_pct: number;
  avg_latency_ms: number;
  status: string;
}

export const HealthPage: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [healthRes, metricsRes] = await Promise.all([
        api.get('/health/detailed'),
        api.get('/health/metrics')
      ]);
      setHealth(healthRes.data);
      setMetrics(metricsRes.data);
    } catch (error) {
      console.error('Erro ao buscar dados de saúde', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // refresh 30s
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: string) => {
    if (status === 'ok') return 'text-success bg-success/10 border border-success/20';
    if (status === 'degraded') return 'text-warning bg-warning/10 border border-warning/20';
    return 'text-danger bg-danger/10 border border-danger/20';
  };

  const getStatusDot = (status: string) => {
    if (status === 'ok') return 'bg-success shadow-[0_0_8px_rgba(16,185,129,0.5)]';
    if (status === 'degraded') return 'bg-warning shadow-[0_0_8px_rgba(245,158,11,0.5)]';
    return 'bg-danger shadow-[0_0_8px_rgba(239,68,68,0.5)]';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <Activity className="text-primary-600" size={24} />
            Painel de Status (Health)
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Monitoramento em tempo real dos serviços e integrações.</p>
        </div>
        <button 
          onClick={fetchData} 
          disabled={loading}
          className="bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50 font-medium px-4 py-2 rounded-lg transition-colors shadow-sm flex items-center gap-2 text-sm disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </div>

      {loading && !health ? (
        <div className="h-64 w-full flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card: Status Geral */}
          {health && (
            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-bold text-neutral-900">Status Geral do Sistema</h2>
                <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${getStatusColor(health.status)}`}>
                  {health.status}
                </span>
              </div>
              <div className="space-y-4">
                <div className="flex justify-between items-center py-3 border-b border-neutral-100">
                  <span className="text-sm font-medium text-neutral-500">Versão da API</span>
                  <span className="text-sm font-bold text-neutral-900 font-mono bg-neutral-100 px-2 py-0.5 rounded">{health.version}</span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-neutral-100">
                  <span className="text-sm font-medium text-neutral-500">Uptime</span>
                  <span className="text-sm font-medium text-neutral-900">
                    {Math.floor(health.uptime_seconds / 3600)}h {Math.floor((health.uptime_seconds % 3600) / 60)}m
                  </span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-sm font-medium text-neutral-500">Última Checagem</span>
                  <span className="text-sm font-medium text-neutral-900">{new Date(health.timestamp).toLocaleString()}</span>
                </div>
              </div>
            </div>
          )}

          {/* Card: Métricas de Tráfego (Últimos 5m) */}
          {metrics && (
            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6">
              <h2 className="text-lg font-bold text-neutral-900 mb-6">Métricas (Últimos 5 min)</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-neutral-50 border border-neutral-100 p-4 rounded-xl">
                  <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">RPM</p>
                  <p className="text-2xl font-bold text-neutral-900">{metrics.rpm}</p>
                </div>
                <div className="bg-neutral-50 border border-neutral-100 p-4 rounded-xl">
                  <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Requisições</p>
                  <p className="text-2xl font-bold text-neutral-900">{metrics.requests_last_5m}</p>
                </div>
                <div className="bg-neutral-50 border border-neutral-100 p-4 rounded-xl">
                  <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-1">Latência Média</p>
                  <p className="text-2xl font-bold text-neutral-900">{metrics.avg_latency_ms.toFixed(0)} <span className="text-sm font-normal text-neutral-500">ms</span></p>
                </div>
                <div className={`p-4 rounded-xl border ${metrics.error_rate_pct > 5 ? 'bg-danger/5 border-danger/20' : 'bg-success/5 border-success/20'}`}>
                  <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${metrics.error_rate_pct > 5 ? 'text-danger-700' : 'text-success-700'}`}>Taxa de Erros</p>
                  <p className={`text-2xl font-bold ${metrics.error_rate_pct > 5 ? 'text-danger' : 'text-success'}`}>
                    {metrics.error_rate_pct.toFixed(2)}%
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Card: Dependências */}
          {health && (
            <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 lg:col-span-2">
              <h2 className="text-lg font-bold text-neutral-900 mb-6">Status dos Serviços</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                {/* Database */}
                <div className={`p-5 border rounded-xl flex flex-col ${health.checks.database.status === 'error' ? 'border-danger/30 bg-danger/5' : 'border-neutral-200'}`}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="bg-primary-50 p-2 rounded-lg text-primary-600">
                      <Database size={20} />
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full ${getStatusDot(health.checks.database.status)}`}></span>
                  </div>
                  <span className="font-bold text-neutral-900 mb-1">PostgreSQL</span>
                  <p className="text-xs font-medium text-neutral-500">Latência: {health.checks.database.response_ms} ms</p>
                  {health.checks.database.error && <p className="text-xs font-medium text-danger mt-2 bg-danger/10 p-2 rounded-md">{health.checks.database.error}</p>}
                </div>

                {/* Redis */}
                <div className={`p-5 border rounded-xl flex flex-col ${health.checks.redis.status === 'error' ? 'border-danger/30 bg-danger/5' : 'border-neutral-200'}`}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="bg-primary-50 p-2 rounded-lg text-primary-600">
                      <Server size={20} />
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full ${getStatusDot(health.checks.redis.status)}`}></span>
                  </div>
                  <span className="font-bold text-neutral-900 mb-1">Redis (Cache)</span>
                  <p className="text-xs font-medium text-neutral-500">Latência: {health.checks.redis.response_ms} ms</p>
                  {health.checks.redis.error && <p className="text-xs font-medium text-danger mt-2 bg-danger/10 p-2 rounded-md">{health.checks.redis.error}</p>}
                </div>

                {/* Storage */}
                <div className={`p-5 border rounded-xl flex flex-col ${health.checks.storage.status === 'error' ? 'border-danger/30 bg-danger/5' : 'border-neutral-200'}`}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="bg-primary-50 p-2 rounded-lg text-primary-600">
                      <Cloud size={20} />
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full ${getStatusDot(health.checks.storage.status)}`}></span>
                  </div>
                  <span className="font-bold text-neutral-900 mb-1">S3 Storage</span>
                  <p className="text-xs font-medium text-neutral-500">Latência: {health.checks.storage.response_ms} ms</p>
                  {health.checks.storage.error && <p className="text-xs font-medium text-danger mt-2 bg-danger/10 p-2 rounded-md">{health.checks.storage.error}</p>}
                </div>

                {/* Backup */}
                <div className={`p-5 border rounded-xl flex flex-col ${health.checks.last_backup.status === 'error' ? 'border-danger/30 bg-danger/5' : 'border-neutral-200'}`}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="bg-primary-50 p-2 rounded-lg text-primary-600">
                      <ShieldAlert size={20} />
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full ${getStatusDot(health.checks.last_backup.status)}`}></span>
                  </div>
                  <span className="font-bold text-neutral-900 mb-1">Backup Crítico</span>
                  <p className="text-xs font-medium text-neutral-500 truncate">
                    Último: {health.checks.last_backup.last_run !== 'N/A' ? new Date(health.checks.last_backup.last_run!).toLocaleString() : 'N/A'}
                  </p>
                  {health.checks.last_backup.error && <p className="text-xs font-medium text-danger mt-2 bg-danger/10 p-2 rounded-md">{health.checks.last_backup.error}</p>}
                </div>

              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
