import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { DollarSign, AlertCircle, Clock, CheckCircle, Smartphone, Search, X, Receipt, Wallet, Calendar } from 'lucide-react';

export const FinancePage: React.FC = () => {
  const [receivables, setReceivables] = useState<any[]>([]);
  const [summary, setSummary] = useState({ total_open: 0, total_overdue: 0, total_upcoming: 0 });
  const [searchTerm, setSearchTerm] = useState('');

  // Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<any>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PIX');
  const [isQuitting, setIsQuitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [recRes, sumRes] = await Promise.all([
        api.get(`/finance/receivable?search=${searchTerm}`),
        api.get('/finance/receivable/summary')
      ]);
      setReceivables(recRes.data);
      setSummary(sumRes.data);
    } catch (err: any) {
      alert('Erro ao carregar dados financeiros: ' + err.message);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 500);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const openPaymentModal = (order: any) => {
    setPaymentOrder(order);
    setPaymentAmount(order.balance.toString());
    setIsQuitting(true); // Default assume quitação integral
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
      fetchData();
    } catch (err: any) {
      alert('Erro ao registrar pagamento: ' + (err.response?.data?.error || err.message));
    }
  };

  const handleSendBill = async (orderId: string) => {
    try {
      const res = await api.post(`/finance/send-bill/${orderId}`, {});
      window.open(res.data.url, '_blank');
      fetchData();
    } catch (err: any) {
      alert('Erro ao gerar cobrança: ' + (err.response?.data?.error || err.message));
    }
  };

  const formatBRL = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'PAGO': return <span className="bg-success/10 text-success px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 w-fit"><CheckCircle size={14}/> Pago</span>;
      case 'VENCIDO': return <span className="bg-danger/10 text-danger px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 w-fit"><AlertCircle size={14}/> Vencido</span>;
      case 'AGUARDANDO_COBRANCA': return <span className="bg-warning/10 text-warning-700 px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 w-fit"><Clock size={14}/> Cobrar</span>;
      default: return <span className="bg-primary-50 text-primary-700 px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 w-fit"><Clock size={14}/> A Vencer</span>;
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <Wallet className="text-primary-600" size={24} />
            Financeiro
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Contas a Receber e Registro de Pagamentos.</p>
        </div>
        
        <div className="relative w-full sm:w-auto">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400" size={18} />
          <input 
            type="text" 
            placeholder="Buscar cliente..." 
            className="pl-9 pr-4 py-2.5 border border-neutral-200 text-neutral-900 text-sm rounded-lg w-full sm:w-72 bg-white focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Resumo Financeiro */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2 text-neutral-500 font-medium text-sm mb-3">
            <Receipt size={18} />
            Total em Aberto
          </div>
          <p className="text-3xl font-bold text-primary-600 tracking-tight">{formatBRL(summary.total_open)}</p>
        </div>
        
        <div className={`bg-white rounded-xl shadow-sm border p-6 flex flex-col justify-between hover:shadow-md transition-shadow ${summary.total_overdue > 0 ? 'border-danger/30' : 'border-neutral-200'}`}>
          <div className="flex items-center gap-2 text-neutral-500 font-medium text-sm mb-3">
            <AlertCircle size={18} className={summary.total_overdue > 0 ? 'text-danger' : ''} />
            Total Vencido
          </div>
          <p className={`text-3xl font-bold tracking-tight ${summary.total_overdue > 0 ? 'text-danger' : 'text-neutral-900'}`}>
            {formatBRL(summary.total_overdue)}
          </p>
        </div>
        
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center gap-2 text-neutral-500 font-medium text-sm mb-3">
            <Calendar size={18} />
            A Vencer (30 dias)
          </div>
          <p className="text-3xl font-bold text-neutral-900 tracking-tight">{formatBRL(summary.total_upcoming)}</p>
        </div>
      </div>

      {/* Lista Mobile (Cards) vs Desktop (Tabela) */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">OS / Cliente</th>
                <th className="px-6 py-4 font-semibold text-right">Valor Total</th>
                <th className="px-6 py-4 font-semibold text-right">Saldo Devedor</th>
                <th className="px-6 py-4 font-semibold text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {receivables.map(r => (
                <tr key={r.id} className="hover:bg-neutral-50/50 transition-colors bg-white">
                  <td className="px-6 py-4 whitespace-nowrap">{getStatusBadge(r.payment_status)}</td>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-neutral-900 text-sm flex items-center gap-2">
                      <span className="text-neutral-500 font-mono text-xs bg-neutral-100 px-1.5 py-0.5 rounded">#{r.order_number}</span>
                      {r.client_name}
                    </div>
                    <div className="text-xs text-neutral-500 mt-1">
                      Prev: {(r.predicted_installation_date || r.scheduled_for) ? new Date(r.predicted_installation_date || r.scheduled_for).toLocaleDateString('pt-BR') : 'Não definida'}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right font-medium text-neutral-600 text-sm whitespace-nowrap">{formatBRL(r.total_price ?? r.total ?? 0)}</td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <span className={`font-bold text-base ${r.balance > 0 ? 'text-danger' : 'text-success'}`}>
                      {formatBRL(r.balance)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-center gap-2">
                      {r.balance > 0 && (
                        <>
                          <button 
                            onClick={() => openPaymentModal(r)}
                            className="bg-success/10 text-success hover:bg-success/20 px-3 py-1.5 rounded-md font-medium flex items-center gap-1.5 text-xs transition-colors"
                          >
                            <DollarSign size={14}/> Baixar
                          </button>
                          <button 
                            onClick={() => handleSendBill(r.id)}
                            className="bg-success text-white hover:bg-emerald-600 px-3 py-1.5 rounded-md font-medium flex items-center gap-1.5 text-xs shadow-sm transition-colors"
                            title="Cobrar via WhatsApp"
                          >
                            <Smartphone size={14}/> Cobrar
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {receivables.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-neutral-500 bg-neutral-50/50">Nenhum recebível encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* View Mobile */}
        <div className="md:hidden p-4 space-y-4 bg-neutral-50/30">
          {receivables.map(r => (
            <div key={r.id} className="bg-white border border-neutral-200 rounded-xl p-5 shadow-sm">
              <div className="flex justify-between items-start mb-3">
                {getStatusBadge(r.payment_status)}
                <span className="text-xs text-neutral-500 font-mono bg-neutral-100 px-2 py-1 rounded">OS #{r.order_number}</span>
              </div>
              <h3 className="font-semibold text-neutral-900 text-base">{r.client_name}</h3>
              <p className="text-sm text-neutral-500 mb-5">Total: {formatBRL(r.total_price ?? r.total ?? 0)}</p>
              
              <div className="flex justify-between items-end border-t border-neutral-100 pt-4">
                <div>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Falta Pagar</p>
                  <p className={`text-xl font-bold tracking-tight ${r.balance > 0 ? 'text-danger' : 'text-success'}`}>
                    {formatBRL(r.balance)}
                  </p>
                </div>
                {r.balance > 0 && (
                  <div className="flex gap-2">
                    <button 
                      onClick={() => openPaymentModal(r)} 
                      className="w-10 h-10 bg-success/10 text-success hover:bg-success/20 rounded-lg flex items-center justify-center transition-colors"
                    >
                      <DollarSign size={18} />
                    </button>
                    <button 
                      onClick={() => handleSendBill(r.id)} 
                      className="w-10 h-10 bg-success text-white hover:bg-emerald-600 rounded-lg flex items-center justify-center shadow-sm transition-colors"
                    >
                      <Smartphone size={18} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {receivables.length === 0 && (
            <div className="p-8 text-center text-neutral-500">Nenhum recebível encontrado.</div>
          )}
        </div>
      </div>

      {/* Modal de Pagamento */}
      {showPaymentModal && paymentOrder && (
        <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-6 border-b border-neutral-100">
              <div>
                <h2 className="text-xl font-bold text-neutral-900 tracking-tight">Registrar Pagamento</h2>
                <p className="text-sm text-neutral-500 mt-1">OS #{paymentOrder.order_number} - {paymentOrder.client_name}</p>
              </div>
              <button onClick={() => setShowPaymentModal(false)} className="text-neutral-400 hover:text-neutral-700 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handlePaymentSubmit} className="p-6 space-y-6 flex-1 overflow-y-auto">
              <div>
                <label className="block text-sm font-semibold text-neutral-700 uppercase tracking-wider mb-2">Saldo Devedor Atual</label>
                <div className="text-2xl font-bold text-neutral-900 bg-neutral-50 p-4 rounded-xl text-center border border-neutral-200">
                  {formatBRL(paymentOrder.balance)}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">Valor Sendo Pago</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-neutral-500 font-medium">R$</span>
                  </div>
                  <input 
                    type="number" 
                    step="0.01"
                    required
                    max={paymentOrder.balance}
                    value={paymentAmount}
                    onChange={e => {
                      setPaymentAmount(e.target.value);
                      if (parseFloat(e.target.value) >= paymentOrder.balance) {
                        setIsQuitting(true);
                      } else {
                        setIsQuitting(false);
                      }
                    }}
                    className="w-full pl-12 pr-4 py-3 bg-white border border-neutral-200 text-neutral-900 text-lg font-bold rounded-xl focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-2">Forma de Pagamento</label>
                <select 
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="w-full p-3 bg-white border border-neutral-200 text-neutral-900 text-sm rounded-xl focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm"
                >
                  <option value="PIX">Pix</option>
                  <option value="DINHEIRO">Dinheiro Espécie</option>
                  <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                  <option value="CARTAO_DEBITO">Cartão de Débito</option>
                  <option value="TRANSFERENCIA">Transferência Bancária</option>
                  <option value="BOLETO">Boleto</option>
                </select>
              </div>

              <label className="flex items-start gap-3 bg-primary-50/50 p-4 rounded-xl border border-primary-100 cursor-pointer hover:bg-primary-50 transition-colors">
                <input 
                  type="checkbox" 
                  checked={isQuitting}
                  onChange={e => setIsQuitting(e.target.checked)}
                  className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500 mt-0.5"
                />
                <span className="font-medium text-sm text-primary-900 leading-snug">Este pagamento quita o saldo pendente (Baixa Total)</span>
              </label>

              <div className="flex gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="flex-1 py-3 px-4 bg-white border border-neutral-200 text-neutral-700 font-medium rounded-xl hover:bg-neutral-50 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-3 px-4 bg-primary-600 text-white font-medium rounded-xl hover:bg-primary-700 transition-colors shadow-sm flex items-center justify-center gap-2"
                >
                  <DollarSign size={18} />
                  Receber
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
