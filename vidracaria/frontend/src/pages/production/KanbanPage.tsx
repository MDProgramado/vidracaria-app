import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, GripVertical, FileText } from 'lucide-react';

const COLUMNS = [
  { id: 'AGUARDANDO_COMPRA', title: 'Aguardando Compra', color: 'bg-neutral-200' },
  { id: 'MATERIAIS_COMPRADOS', title: 'Materiais Comprados', color: 'bg-indigo-100' },
  { id: 'EM_CORTE_MONTAGEM', title: 'Em Corte/Montagem', color: 'bg-warning/20' },
  { id: 'PRONTO_PARA_INSTALACAO', title: 'Pronto p/ Instalação', color: 'bg-primary-100' },
  { id: 'EM_INSTALACAO', title: 'Em Instalação', color: 'bg-primary-200' },
  { id: 'CONCLUIDO_AGUARDANDO_PAGAMENTO', title: 'Aguardando Pagto', color: 'bg-success/20' },
  { id: 'FINALIZADO', title: 'Finalizado', color: 'bg-neutral-300' }
];

import { ErrorModal } from '../../components/shared/ErrorModal';

export const KanbanPage: React.FC = () => {
  const [data, setData] = useState<Record<string, any[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorOrderId, setErrorOrderId] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchKanban = useCallback(async () => {
    try {
      const res = await api.get('/orders/kanban');
      setData(res.data);
    } catch (err: any) {
      setErrorMessage('Erro ao carregar kanban: ' + (err.message || 'Falha de conexão'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKanban();
  }, [fetchKanban]);

  const handleDragStart = (e: React.DragEvent, orderId: string, sourceCol: string) => {
    e.dataTransfer.setData('orderId', orderId);
    e.dataTransfer.setData('sourceCol', sourceCol);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetCol: string) => {
    e.preventDefault();
    const orderId = e.dataTransfer.getData('orderId');
    const sourceCol = e.dataTransfer.getData('sourceCol');

    if (sourceCol === targetCol) return;

    // Movimentação otimista
    const sourceItems = [...(data[sourceCol] || [])];
    const targetItems = [...(data[targetCol] || [])];
    
    const itemIndex = sourceItems.findIndex(i => i.id === orderId);
    if (itemIndex === -1) return;
    
    const [movedItem] = sourceItems.splice(itemIndex, 1);
    movedItem.status = targetCol;
    targetItems.push(movedItem);

    setData(prev => ({
      ...prev,
      [sourceCol]: sourceItems,
      [targetCol]: targetItems
    }));

    try {
      await api.put(`/orders/${orderId}/status`, { status: targetCol });
    } catch (error: any) {
      const msg = error.response?.data?.error || 'Erro ao atualizar status da Ordem de Serviço';
      setErrorMessage(msg);
      if (msg.includes('ANTI-008')) {
        setErrorOrderId(orderId);
      } else {
        setErrorOrderId(null);
      }
      fetchKanban();
    }
  };

  if (isLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center min-h-[calc(100vh-64px)]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col p-4 md:p-6 overflow-hidden max-w-[1600px] mx-auto w-full">
      <div className="mb-6 flex justify-between items-center shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <LayoutGrid className="text-primary-600" size={24} />
            Quadro de Produção
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Acompanhe o fluxo de trabalho das Ordens de Serviço.</p>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto pb-4 hide-scrollbar">
        <div className="flex gap-4 h-full min-w-max items-start">
          {COLUMNS.map(col => (
            <div 
              key={col.id} 
              className="w-[320px] bg-neutral-100/80 rounded-xl border border-neutral-200/60 flex flex-col max-h-full"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.id)}
            >
              <div className="p-3.5 border-b border-neutral-200/60 flex justify-between items-center bg-white/50 rounded-t-xl shrink-0">
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${col.color.replace('bg-', 'bg-opacity-100 bg-').split('/')[0]}`}></div>
                  <span className="font-semibold text-neutral-800 text-sm uppercase tracking-wider">{col.title}</span>
                </div>
                <span className="bg-white border border-neutral-200 text-neutral-600 text-xs px-2 py-0.5 rounded-md font-medium shadow-sm">
                  {data[col.id]?.length || 0}
                </span>
              </div>
              
              <div className="p-3 flex-1 overflow-y-auto space-y-3 hide-scrollbar">
                {data[col.id]?.map(order => (
                  <div 
                    key={order.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, order.id, col.id)}
                    className="bg-white p-4 rounded-xl shadow-sm border border-neutral-200 cursor-grab active:cursor-grabbing hover:border-primary-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-1.5">
                        <GripVertical size={14} className="text-neutral-300 group-hover:text-neutral-400 -ml-1" />
                        <span className="font-bold text-neutral-900 tracking-tight">#{order.number}</span>
                      </div>
                      <span className="text-xs font-medium text-neutral-500 bg-neutral-100 px-2 py-1 rounded-md">
                        {new Date(order.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    
                    <p className="text-sm text-neutral-700 font-medium truncate mb-1" title={order.client_name}>
                      {order.client_name}
                    </p>
                    <p className="text-xs text-neutral-500 mb-4">
                      R$ {Number(order.total).toFixed(2).replace('.', ',')}
                    </p>
                    
                    <div className="mt-auto pt-3 border-t border-neutral-100 flex justify-end gap-2">
                      <button 
                        onClick={() => navigate(`/orders/${order.id}/purchase-list`)}
                        className="flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700 bg-primary-50 hover:bg-primary-100 px-2.5 py-1.5 rounded-md transition-colors"
                      >
                        <FileText size={14} />
                        Lista
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <ErrorModal
        isOpen={Boolean(errorMessage)}
        title="Regra do Sistema Exigida"
        message={errorMessage || ''}
        onClose={() => {
          setErrorMessage(null);
          setErrorOrderId(null);
        }}
        actionLabel={errorOrderId ? 'Abrir Lista de Compras' : undefined}
        onAction={errorOrderId ? () => navigate(`/orders/${errorOrderId}/purchase-list`) : undefined}
      />
    </div>
  );
};
