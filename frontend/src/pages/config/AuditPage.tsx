import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { ClipboardList, RefreshCw, X, Eye } from 'lucide-react';

interface AuditLog {
  id: number;
  user_id: string | null;
  /** Admin da plataforma, quando a gravação veio de um acesso de suporte (etapa 6). */
  support_by?: string | null;
  action: string;
  entity: string;
  entity_id: string;
  old_values: any;
  new_values: any;
  created_at: string;
}

export const AuditPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await api.get('/audit');
      setLogs(res.data);
    } catch (error) {
      console.error('Failed to fetch audit logs', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <ClipboardList className="text-primary-600" size={24} />
            Logs de Auditoria
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Rastreamento de todas as alterações feitas no sistema.</p>
        </div>
        <button 
          onClick={fetchLogs} 
          disabled={loading}
          className="bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50 font-medium px-4 py-2 rounded-lg transition-colors shadow-sm flex items-center gap-2 text-sm disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        {loading && logs.length === 0 ? (
          <div className="h-64 w-full flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-neutral-50 border-b border-neutral-200">
                <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                  <th className="px-6 py-4 font-semibold">ID</th>
                  <th className="px-6 py-4 font-semibold">Data</th>
                  <th className="px-6 py-4 font-semibold">Usuário</th>
                  <th className="px-6 py-4 font-semibold">Ação</th>
                  <th className="px-6 py-4 font-semibold">Entidade</th>
                  <th className="px-6 py-4 font-semibold">ID Entidade</th>
                  <th className="px-6 py-4 font-semibold text-right">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500 font-mono">#{log.id}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-900 font-medium">{new Date(log.created_at).toLocaleString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600">
                      {log.user_id ? <span className="bg-primary-50 text-primary-700 px-2 py-0.5 rounded text-xs font-semibold">{log.user_id}</span> : <span className="text-neutral-400 italic">Sistema</span>}
                      {log.support_by && <span className="ml-2 bg-amber-100 text-amber-900 px-2 py-0.5 rounded text-xs font-semibold">Suporte</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded">{log.action}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600 font-medium">{log.entity}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-500 font-mono">{log.entity_id}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <button 
                        onClick={() => setSelectedLog(log)}
                        className="text-primary-600 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-md transition-colors inline-flex items-center gap-1.5 text-sm font-medium"
                      >
                        <Eye size={14} /> Ver
                      </button>
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && !loading && (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-neutral-500">
                      Nenhum log de auditoria encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedLog && (
        <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-xl font-bold text-neutral-900">Detalhes do Evento #{selectedLog.id}</h2>
                <p className="text-sm text-neutral-500 mt-1">{new Date(selectedLog.created_at).toLocaleString()}</p>
              </div>
              <button 
                onClick={() => setSelectedLog(null)} 
                className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-full transition-colors"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-6">
              <div className="flex gap-4">
                <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-xl flex-1">
                  <p className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1">Ação</p>
                  <p className="font-semibold text-neutral-900">{selectedLog.action}</p>
                </div>
                <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-xl flex-1">
                  <p className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1">Entidade</p>
                  <p className="font-semibold text-neutral-900">{selectedLog.entity} <span className="text-neutral-400 text-sm font-normal">({selectedLog.entity_id})</span></p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col">
                  <h3 className="text-sm font-bold text-danger-700 mb-2 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-danger"></span>
                    Valores Anteriores
                  </h3>
                  <div className="bg-neutral-50 border border-neutral-200 rounded-xl overflow-hidden flex-1">
                    <pre className="p-4 text-xs font-mono text-neutral-700 overflow-auto w-full h-full">
                      {JSON.stringify(selectedLog.old_values, null, 2)}
                    </pre>
                  </div>
                </div>
                <div className="flex flex-col">
                  <h3 className="text-sm font-bold text-success-700 mb-2 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-success"></span>
                    Novos Valores
                  </h3>
                  <div className="bg-neutral-50 border border-neutral-200 rounded-xl overflow-hidden flex-1">
                    <pre className="p-4 text-xs font-mono text-neutral-700 overflow-auto w-full h-full">
                      {JSON.stringify(selectedLog.new_values, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
