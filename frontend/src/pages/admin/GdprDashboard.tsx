import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { ShieldAlert, Trash2, XCircle, CheckCircle, Clock, X, AlertTriangle, Link2 } from 'lucide-react';
import { LigarClienteModal } from '../../components/gdpr/LigarClienteModal';

/** Pedido do link público chega sem cliente: mostra o contato que a pessoa deixou (etapa 4). */
const nomeDoPedido = (req: any) => req.client_name || req.contact_name || '—';
const contatoDoPedido = (req: any) => req.client_phone || req.contact_phone || req.contact_email || '—';

export function GdprDashboard() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'PROCESSED' | 'REJECTED'>('ALL');

  // Modal States
  const [processModalId, setProcessModalId] = useState<string | null>(null);
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [pedidoParaLigar, setPedidoParaLigar] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = async () => {
    try {
      setLoading(true);
      const res = await api.get('/gdpr/requests');
      setRequests(res.data);
    } catch (err) {
      console.error('Erro ao carregar solicitações LGPD', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleConfirmProcess = async () => {
    if (!processModalId) return;
    try {
      setSubmitting(true);
      await api.post(`/gdpr/process-deletion/${processModalId}`);
      alert('Dados anonimizados com sucesso. Mídias e anexos pessoais foram removidos, mantendo apenas os registros fiscais.');
      setProcessModalId(null);
      loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erro ao processar anonimização');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalId) return;

    try {
      setSubmitting(true);
      await api.post(`/gdpr/reject-deletion/${rejectModalId}`, { reason: rejectionReason });
      alert('Solicitação de exclusão rejeitada com sucesso.');
      setRejectModalId(null);
      setRejectionReason('');
      loadRequests();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erro ao rejeitar solicitação');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = requests.filter(r => {
    if (statusFilter === 'ALL') return true;
    return r.status === statusFilter;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PROCESSED':
        return (
          <span className="px-2.5 py-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100">
            <CheckCircle size={12} /> Processada
          </span>
        );
      case 'REJECTED':
        return (
          <span className="px-2.5 py-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold rounded-md bg-neutral-100 text-neutral-600 border border-neutral-200">
            <XCircle size={12} /> Rejeitada
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold rounded-md bg-amber-50 text-amber-700 border border-amber-100">
            <Clock size={12} /> Pendente
          </span>
        );
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <ShieldAlert className="text-primary-600" size={24} />
            Painel LGPD (Solicitações de Exclusão)
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Gerencie e processe as solicitações de anonimização de dados dos clientes.</p>
        </div>

        {/* Filtros de Status */}
        {/* Filtros de Status */}
        <div className="flex flex-wrap bg-white rounded-xl p-1 border border-neutral-200 shadow-sm text-xs font-medium w-full sm:w-auto gap-1">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg transition-colors min-h-[36px] ${statusFilter === 'ALL' ? 'bg-primary-50 text-primary-700 font-bold' : 'text-neutral-600 hover:text-neutral-900'}`}
          >
            Todos ({requests.length})
          </button>
          <button
            onClick={() => setStatusFilter('PENDING')}
            className={`px-3 py-1.5 rounded-lg transition-colors min-h-[36px] ${statusFilter === 'PENDING' ? 'bg-amber-50 text-amber-700 font-bold' : 'text-neutral-600 hover:text-neutral-900'}`}
          >
            Pendentes ({requests.filter(r => r.status === 'PENDING').length})
          </button>
          <button
            onClick={() => setStatusFilter('PROCESSED')}
            className={`px-3 py-1.5 rounded-lg transition-colors min-h-[36px] ${statusFilter === 'PROCESSED' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-neutral-600 hover:text-neutral-900'}`}
          >
            Processadas ({requests.filter(r => r.status === 'PROCESSED').length})
          </button>
          <button
            onClick={() => setStatusFilter('REJECTED')}
            className={`px-3 py-1.5 rounded-lg transition-colors min-h-[36px] ${statusFilter === 'REJECTED' ? 'bg-neutral-100 text-neutral-800 font-bold' : 'text-neutral-600 hover:text-neutral-900'}`}
          >
            Rejeitadas ({requests.filter(r => r.status === 'REJECTED').length})
          </button>
        </div>
      </div>
      
      <div className="bg-white shadow-sm rounded-xl border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="h-64 w-full flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                    <th className="px-6 py-4 font-semibold">Cliente</th>
                    <th className="px-6 py-4 font-semibold">Telefone</th>
                    <th className="px-6 py-4 font-semibold">Status</th>
                    <th className="px-6 py-4 font-semibold">Data Solicitação</th>
                    <th className="px-6 py-4 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredRequests.map(req => (
                    <tr key={req.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-neutral-900">
                        {nomeDoPedido(req)}
                        {!req.client_id && <span className="block text-xs font-normal text-amber-700">Sem cliente ligado</span>}
                        {req.message && <span className="block text-xs font-normal text-neutral-500 max-w-xs whitespace-normal">{req.message}</span>}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600">{contatoDoPedido(req)}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(req.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-600">
                        {new Date(req.requested_at).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        {req.status === 'PENDING' && (
                          <div className="flex justify-end gap-2">
                            {!req.client_id ? (
                              <button
                                onClick={() => setPedidoParaLigar(req)}
                                className="text-primary-700 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg border border-primary-200 transition-colors inline-flex items-center gap-1.5 font-medium text-xs shadow-sm min-h-[38px]"
                              >
                                <Link2 size={14} />
                                Ligar a um cliente
                              </button>
                            ) : (
                            <button
                              onClick={() => setProcessModalId(req.id)}
                              className="text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg border border-red-200 transition-colors inline-flex items-center gap-1.5 font-medium text-xs shadow-sm min-h-[38px]"
                            >
                              <Trash2 size={14} />
                              Processar Exclusão
                            </button>
                            )}
                            <button
                              onClick={() => setRejectModalId(req.id)}
                              className="text-neutral-700 hover:text-neutral-900 bg-neutral-100 hover:bg-neutral-200 px-3 py-1.5 rounded-lg border border-neutral-300 transition-colors inline-flex items-center gap-1.5 font-medium text-xs min-h-[38px]"
                            >
                              <XCircle size={14} />
                              Rejeitar
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredRequests.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-neutral-500">
                        <ShieldAlert size={48} className="mx-auto text-neutral-300 mb-3" />
                        <p className="font-medium text-neutral-700 text-sm">Nenhuma solicitação de exclusão de dados pendente.</p>
                        <p className="text-xs text-neutral-400 mt-1">Todas as solicitações GDPR estão atualizadas.</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="block md:hidden divide-y divide-neutral-100">
              {filteredRequests.map(req => (
                <div key={req.id} className="p-4 space-y-3 bg-white">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-neutral-900 text-sm">{nomeDoPedido(req)}</h4>
                      <p className="text-xs text-neutral-500">{contatoDoPedido(req)}</p>
                      {!req.client_id && <p className="text-xs text-amber-700">Sem cliente ligado</p>}
                      {req.message && <p className="text-xs text-neutral-500 mt-1">{req.message}</p>}
                    </div>
                    {getStatusBadge(req.status)}
                  </div>

                  <div className="flex justify-between items-center text-xs text-neutral-500 pt-2 border-t border-neutral-50">
                    <span>Solicitado em: <strong>{new Date(req.requested_at).toLocaleDateString('pt-BR')}</strong></span>
                  </div>

                  {req.status === 'PENDING' && (
                    <div className="pt-2 flex justify-end gap-2">
                      {!req.client_id ? (
                        <button
                          onClick={() => setPedidoParaLigar(req)}
                          className="px-3 py-2 bg-primary-50 text-primary-700 border border-primary-200 rounded-lg text-xs font-bold flex items-center gap-1.5 min-h-[44px]"
                        >
                          <Link2 size={14} /> Ligar a um cliente
                        </button>
                      ) : (
                      <button
                        onClick={() => setProcessModalId(req.id)}
                        className="px-3 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-bold flex items-center gap-1.5 min-h-[44px]"
                      >
                        <Trash2 size={14} /> Processar Exclusão
                      </button>
                      )}
                      <button
                        onClick={() => setRejectModalId(req.id)}
                        className="px-3 py-2 bg-neutral-100 text-neutral-700 border border-neutral-200 rounded-lg text-xs font-bold flex items-center gap-1.5 min-h-[44px]"
                      >
                        <XCircle size={14} /> Rejeitar
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {filteredRequests.length === 0 && (
                <div className="p-8 text-center text-neutral-500 text-xs">
                  Nenhuma solicitação de exclusão de dados encontrada.
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {pedidoParaLigar && (
        <LigarClienteModal
          pedido={pedidoParaLigar}
          onFechar={() => setPedidoParaLigar(null)}
          onLigado={() => {
            setPedidoParaLigar(null);
            loadRequests();
          }}
        />
      )}

      {/* Modal de Confirmação de Exclusão (Processar) */}
      {processModalId && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto flex flex-col">
            <div className="p-6 space-y-4">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <AlertTriangle size={24} />
              </div>
              <div className="text-center space-y-2">
                <h3 className="text-lg font-bold text-neutral-900">Confirmar Anonimização LGPD</h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Atenção: Esta ação é <strong>IRREVERSÍVEL</strong>. O nome, CPF/CNPJ e anexos do cliente serão anonimizados/excluídos. Os dados orçamentários e financeiros serão mantidos conforme exigência fiscal de 5 anos.
                </p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setProcessModalId(null)}
                  disabled={submitting}
                  className="flex-1 py-3 px-4 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 text-sm min-h-[44px]"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmProcess}
                  disabled={submitting}
                  className="flex-1 py-3 px-4 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 text-sm shadow-sm disabled:opacity-50 min-h-[44px]"
                >
                  {submitting ? 'Processando...' : 'Sim, Anonimizar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Rejeição de Solicitação */}
      {rejectModalId && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto flex flex-col">
            <div className="flex justify-between items-center p-6 border-b border-neutral-100">
              <h3 className="text-lg font-bold text-neutral-900">Rejeitar Solicitação LGPD</h3>
              <button onClick={() => setRejectModalId(null)} className="text-neutral-400 hover:text-neutral-600 p-2 rounded-lg hover:bg-neutral-100 min-h-[44px] min-w-[44px] flex items-center justify-center">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Justificativa da Rejeição</label>
                <textarea
                  rows={3}
                  required
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ex: Cliente possui ordem de serviço ativa em andamento."
                  className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 focus:ring-primary-500 focus:border-primary-500 shadow-sm"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModalId(null)}
                  className="flex-1 py-3 px-4 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 text-sm min-h-[44px]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 px-4 bg-neutral-800 text-white font-medium rounded-xl hover:bg-neutral-900 text-sm shadow-sm disabled:opacity-50 min-h-[44px]"
                >
                  {submitting ? 'Rejeitando...' : 'Confirmar Rejeição'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
