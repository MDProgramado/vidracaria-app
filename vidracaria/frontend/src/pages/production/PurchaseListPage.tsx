import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, CheckCircle2, MessageCircle, ShoppingCart, Trash2, Box, PenTool } from 'lucide-react';

export const PurchaseListPage: React.FC = () => {
  const { id } = useParams<{ id: string }>(); // Order ID
  const navigate = useNavigate();
  const [list, setList] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchList = useCallback(async () => {
    try {
      const res = await api.get(`/orders/${id}/purchase-list`);
      setList(res.data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        // Generate list if not found
        try {
          const genRes = await api.post(`/orders/${id}/purchase-list`, {});
          setList(genRes.data);
        } catch (genErr: any) {
          alert('Erro ao gerar lista: ' + genErr.message);
        }
      } else {
        alert('Erro ao buscar lista: ' + err.message);
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleDeleteItem = async (itemId: string) => {
    if (!confirm('Deseja realmente remover este item da lista de compras?')) return;
    try {
      await api.delete(`/orders/${id}/purchase-list/items/${itemId}`);
      fetchList();
    } catch (err: any) {
      alert('Erro ao deletar: ' + err.message);
    }
  };

  const markAsPurchased = async () => {
    try {
      await api.put(`/orders/${id}/purchase-list/status`, { action: 'purchased' });
      alert('Lista marcada como comprada! A OS já pode avançar para instalação.');
      fetchList();
    } catch (err: any) {
      alert('Erro ao atualizar: ' + err.message);
    }
  };

  const sendWhatsApp = () => {
    if (!list || !list.items) return;
    let text = `*Lista de Compras - OS #${id?.split('-')[0]}*\n\n`;
    
    const glass = list.items.filter((i: any) => i.is_glass);
    const acc = list.items.filter((i: any) => !i.is_glass);

    if (glass.length > 0) {
      text += `*VIDROS:*\n`;
      glass.forEach((g: any) => {
        const plates = Math.ceil(g.quantity / 5);
        text += `- ${g.product_name}: ${Number(g.quantity).toFixed(2)} m² (${plates} chapa(s) padrão)\n`;
      });
      text += `\n`;
    }

    if (acc.length > 0) {
      text += `*ACESSÓRIOS:*\n`;
      acc.forEach((a: any) => {
        text += `- ${a.product_name}: ${a.quantity} ${a.unit}\n`;
      });
    }

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  if (isLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
      </div>
    );
  }
  
  if (!list) return <div className="p-8 text-center text-neutral-500 font-medium">Lista não encontrada.</div>;

  const glassItems = list.items.filter((i: any) => i.is_glass);
  const accItems = list.items.filter((i: any) => !i.is_glass);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <button 
            onClick={() => navigate('/kanban')} 
            className="flex items-center gap-2 text-neutral-500 hover:text-neutral-900 transition-colors mb-2"
          >
            <ChevronLeft size={18} />
            <span className="text-sm font-medium">Voltar ao Kanban</span>
          </button>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Lista de Compras</h1>
          <p className="text-neutral-500 text-sm mt-1">Ref. OS: <span className="font-mono text-neutral-600 bg-neutral-100 px-1.5 py-0.5 rounded">{id}</span></p>
        </div>
      </div>

      {list.purchased_at && (
        <div className="bg-success/10 border border-success/20 p-5 rounded-xl flex gap-3 shadow-sm items-start">
          <CheckCircle2 className="text-success shrink-0 mt-0.5" size={20} />
          <div>
            <p className="text-success font-semibold text-sm">Materiais marcados como comprados em {new Date(list.purchased_at).toLocaleString()}</p>
            <p className="text-sm text-success/80 mt-1">A trava ANTI-008 foi liberada. A OS pode ser enviada para instalação.</p>
          </div>
        </div>
      )}

      {/* Vidros */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        <div className="border-b border-neutral-200 px-6 py-4 flex items-center gap-2 bg-neutral-50/50">
          <Box className="text-primary-600" size={20} />
          <h2 className="font-semibold text-neutral-900 tracking-tight">Vidros Consolidados</h2>
          <span className="text-xs font-medium bg-neutral-200 text-neutral-700 px-2 py-0.5 rounded-md ml-2">Margem de 10%</span>
        </div>
        
        <div className="p-0 overflow-x-auto">
          {glassItems.length === 0 ? (
            <p className="text-neutral-500 p-8 text-center bg-neutral-50/50">Nenhum vidro nesta OS.</p>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-neutral-50 border-b border-neutral-200">
                <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                  <th className="px-6 py-3 font-semibold">Produto</th>
                  <th className="px-6 py-3 font-semibold text-right">M² Total</th>
                  <th className="px-6 py-3 font-semibold text-center">Chapas Sugeridas (5m²)</th>
                  <th className="px-6 py-3 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {glassItems.map((g: any) => {
                  const plates = Math.ceil(g.quantity / 5);
                  return (
                    <tr key={g.id} className="hover:bg-neutral-50/50 transition-colors bg-white">
                      <td className="px-6 py-4 font-medium text-neutral-800 text-sm">{g.product_name}</td>
                      <td className="px-6 py-4 text-right text-neutral-600 text-sm whitespace-nowrap">{Number(g.quantity).toFixed(2)} m²</td>
                      <td className="px-6 py-4 text-center text-primary-600 font-bold text-sm">{plates}</td>
                      <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => handleDeleteItem(g.id)} 
                          className="text-neutral-400 hover:text-danger hover:bg-danger/10 p-1.5 rounded-md transition-colors"
                          title="Remover Item"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Acessórios */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        <div className="border-b border-neutral-200 px-6 py-4 flex items-center gap-2 bg-neutral-50/50">
          <PenTool className="text-primary-600" size={20} />
          <h2 className="font-semibold text-neutral-900 tracking-tight">Acessórios / Ferragens</h2>
        </div>
        
        <div className="p-0 overflow-x-auto">
          {accItems.length === 0 ? (
            <p className="text-neutral-500 p-8 text-center bg-neutral-50/50">Nenhum acessório nesta OS.</p>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-neutral-50 border-b border-neutral-200">
                <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                  <th className="px-6 py-3 font-semibold">Produto</th>
                  <th className="px-6 py-3 font-semibold text-right">Quantidade</th>
                  <th className="px-6 py-3 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {accItems.map((a: any) => (
                  <tr key={a.id} className="hover:bg-neutral-50/50 transition-colors bg-white">
                    <td className="px-6 py-4 font-medium text-neutral-800 text-sm">{a.product_name}</td>
                    <td className="px-6 py-4 text-right text-neutral-600 text-sm whitespace-nowrap">{a.quantity} {a.unit}</td>
                    <td className="px-6 py-4 text-center">
                      <button 
                        onClick={() => handleDeleteItem(a.id)} 
                        className="text-neutral-400 hover:text-danger hover:bg-danger/10 p-1.5 rounded-md transition-colors"
                        title="Remover Item"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mt-8">
        <button 
          onClick={sendWhatsApp}
          className="flex-1 flex justify-center items-center gap-2 bg-success text-white px-6 py-3.5 rounded-xl shadow-sm hover:bg-emerald-600 transition-colors font-medium"
        >
          <MessageCircle size={20} />
          Enviar ao Distribuidor (WhatsApp)
        </button>
        <button 
          onClick={markAsPurchased}
          disabled={!!list.purchased_at}
          className="flex-1 flex justify-center items-center gap-2 bg-primary-600 text-white px-6 py-3.5 rounded-xl shadow-sm hover:bg-primary-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {list.purchased_at ? (
            <>
              <CheckCircle2 size={20} />
              Já Comprado
            </>
          ) : (
            <>
              <ShoppingCart size={20} />
              Marcar como Comprado
            </>
          )}
        </button>
      </div>

    </div>
  );
};
