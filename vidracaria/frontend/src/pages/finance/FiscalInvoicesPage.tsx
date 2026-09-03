import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { fiscalService, FiscalInvoice } from '../../services/configService';
import { Receipt, Search, Filter, Ban, FileText, CheckCircle2, AlertCircle, Clock, X, Plus } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export const FiscalInvoicesPage: React.FC = () => {
  const [invoices, setInvoices] = useState<FiscalInvoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [orderFilter, setOrderFilter] = useState<string>('');

  const [isCanceling, setIsCanceling] = useState<string | null>(null);

  // Emit Note Modal
  const [showEmitModal, setShowEmitModal] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<string>('');
  const [invoiceType, setInvoiceType] = useState<'NFS-e' | 'NFe' | 'NFC-e'>('NFS-e');
  const [isEmitting, setIsEmitting] = useState(false);
  const [emitError, setEmitError] = useState<string | null>(null);

  const fetchInvoices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fiscalService.listInvoices({
        status: statusFilter || undefined,
      });
      setInvoices(data);
    } catch (e: any) {
      setError(e.message || 'Erro ao carregar notas fiscais');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const openEmitModal = async () => {
    setShowEmitModal(true);
    setEmitError(null);
    setSelectedOrder('');
    setInvoiceType('NFS-e');
    try {
      const res = await api.get('/orders');
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (e: any) {
      setEmitError(e?.response?.data?.error || 'Erro ao carregar Ordens de Serviço');
    }
  };

  const handleEmit = async () => {
    if (!selectedOrder) {
      setEmitError('Selecione uma Ordem de Serviço.');
      return;
    }
    setIsEmitting(true);
    setEmitError(null);
    try {
      await fiscalService.createInvoice(selectedOrder, invoiceType);
      setShowEmitModal(false);
      fetchInvoices();
    } catch (e: any) {
      setEmitError(e?.response?.data?.error || e.message || 'Erro ao emitir nota fiscal');
    } finally {
      setIsEmitting(false);
    }
  };

  const handleCancel = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja cancelar esta nota fiscal? Esta ação não pode ser desfeita.')) {
      return;
    }
    
    setIsCanceling(id);
    try {
      await fiscalService.cancelInvoice(id);
      fetchInvoices();
    } catch (e: any) {
      alert(e.message || 'Erro ao cancelar nota');
    } finally {
      setIsCanceling(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'EMITIDA':
        return <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-full flex items-center gap-1"><CheckCircle2 size={12}/> Emitida</span>;
      case 'PENDENTE':
        return <span className="px-2.5 py-1 bg-amber-100 text-amber-800 text-xs font-semibold rounded-full flex items-center gap-1"><Clock size={12}/> Pendente</span>;
      case 'CANCELADA':
        return <span className="px-2.5 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded-full flex items-center gap-1"><Ban size={12}/> Cancelada</span>;
      case 'REJEITADA':
        return <span className="px-2.5 py-1 bg-orange-100 text-orange-800 text-xs font-semibold rounded-full flex items-center gap-1"><AlertCircle size={12}/> Rejeitada</span>;
      default:
        return <span className="px-2.5 py-1 bg-neutral-100 text-neutral-800 text-xs font-semibold rounded-full">{status}</span>;
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    if (orderFilter && inv.order_number) {
      return String(inv.order_number).includes(orderFilter);
    }
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl p-6 sm:p-8 shadow-md flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl text-primary-300">
            <Receipt size={32} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Notas Fiscais</h1>
            <p className="text-slate-300 text-sm mt-1">
              Gerencie as notas fiscais emitidas (NFS-e, NFe, NFC-e)
            </p>
          </div>
        </div>
        <button
          onClick={openEmitModal}
          className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-4 py-2.5 rounded-xl shadow-md transition-colors text-sm"
        >
          <Plus size={18} />
          Emitir Nota
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-4 flex flex-col sm:flex-row gap-4 items-end">
        <div className="flex-1">
          <label className="block text-xs font-medium text-neutral-500 mb-1">Buscar por OS</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
            <input 
              type="text" 
              placeholder="Nº da OS..."
              value={orderFilter}
              onChange={e => setOrderFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-neutral-200 rounded-lg text-sm focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        </div>
        <div className="flex-1">
          <label className="block text-xs font-medium text-neutral-500 mb-1">Status</label>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={16} />
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-neutral-200 rounded-lg text-sm focus:ring-primary-500 focus:border-primary-500 appearance-none bg-white"
            >
              <option value="">Todos os status</option>
              <option value="EMITIDA">Emitida</option>
              <option value="PENDENTE">Pendente</option>
              <option value="REJEITADA">Rejeitada</option>
              <option value="CANCELADA">Cancelada</option>
            </select>
          </div>
        </div>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-600 font-medium">{error}</div>
        ) : filteredInvoices.length === 0 ? (
          <div className="p-12 text-center text-neutral-500 flex flex-col items-center">
            <Receipt size={48} className="text-neutral-300 mb-4" />
            <p className="font-medium text-lg text-neutral-700">Nenhuma nota fiscal encontrada</p>
            <p className="text-sm mt-1">As notas emitidas a partir das Ordens de Serviço aparecerão aqui.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-xs uppercase text-neutral-500 font-semibold">
                  <th className="px-6 py-4">Nota / Tipo</th>
                  <th className="px-6 py-4">OS vinculada</th>
                  <th className="px-6 py-4">Valor</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-sm">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-neutral-900">
                        {inv.invoice_number ? `#${inv.invoice_number}` : 'S/N'}
                        {inv.invoice_series && ` - ${inv.invoice_series}`}
                      </div>
                      <div className="text-xs font-medium text-neutral-500 bg-neutral-100 inline-block px-1.5 py-0.5 rounded mt-1">
                        {inv.invoice_type}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {inv.order_number ? (
                        <div>
                          <span className="font-semibold text-primary-700">OS #{String(inv.order_number).padStart(4, '0')}</span>
                          <div className="text-xs text-neutral-500 mt-0.5 truncate max-w-[150px]" title={inv.client_name}>{inv.client_name}</div>
                        </div>
                      ) : (
                        <span className="text-neutral-400 italic">Avulsa</span>
                      )}
                    </td>
                    <td className="px-6 py-4 font-semibold text-neutral-700">
                      {formatCurrency(inv.valor_total || 0)}
                    </td>
                    <td className="px-6 py-4">
                      {getStatusBadge(inv.status)}
                      {inv.status === 'REJEITADA' && inv.error_message && (
                        <div className="text-[10px] text-red-600 mt-1 max-w-[150px] truncate" title={inv.error_message}>
                          {inv.error_message}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-neutral-500">
                      {inv.issued_at ? new Date(inv.issued_at).toLocaleDateString('pt-BR') : new Date(inv.created_at).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {(inv.status === 'EMITIDA' && inv.xml_url) && (
                          <button title="Baixar XML" className="p-1.5 text-neutral-400 hover:text-primary-600 hover:bg-primary-50 rounded">
                            <FileText size={18} />
                          </button>
                        )}
                        {(inv.status === 'PENDENTE' || inv.status === 'EMITIDA' || inv.status === 'REJEITADA') && (
                          <button 
                            onClick={() => handleCancel(inv.id)}
                            disabled={isCanceling === inv.id}
                            title="Cancelar Nota" 
                            className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded disabled:opacity-50"
                          >
                            <Ban size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Emitir Nota */}
      {showEmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-800 flex items-center gap-2">
                <Receipt size={20} className="text-primary-600" />
                Emitir Nota Fiscal
              </h2>
              <button onClick={() => setShowEmitModal(false)} className="p-1.5 text-neutral-400 hover:text-neutral-700 rounded-lg hover:bg-neutral-100">
                <X size={20} />
              </button>
            </div>

            {emitError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex gap-2">
                <AlertCircle size={18} className="shrink-0 text-red-600" />
                <span>{emitError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Ordem de Serviço *</label>
              <select
                value={selectedOrder}
                onChange={e => setSelectedOrder(e.target.value)}
                className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="">Selecione a OS...</option>
                {orders.map(o => (
                  <option key={o.id} value={o.id}>
                    OS #{String(o.number || '').padStart(4, '0')} - {o.client_name || 'Cliente'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Tipo de Nota *</label>
              <div className="grid grid-cols-3 gap-2">
                {(['NFS-e', 'NFe', 'NFC-e'] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInvoiceType(t)}
                    className={`px-2 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                      invoiceType === t
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3 border-t border-neutral-100">
              <button
                onClick={() => setShowEmitModal(false)}
                className="px-4 py-2 text-sm font-semibold text-neutral-600 hover:bg-neutral-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleEmit}
                disabled={isEmitting}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm transition-colors"
              >
                <Plus size={16} />
                {isEmitting ? 'Emitindo...' : 'Emitir Nota'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
