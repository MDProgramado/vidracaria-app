import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, GripVertical, ClipboardList, ExternalLink, ShoppingCart, ArrowRightLeft } from 'lucide-react';
import { ErrorModal } from '../../components/shared/ErrorModal';
import { formatBudgetNumber, formatClientCode, formatCurrency } from '../../utils/formatters';

const COLUMNS = [
  { id: 'AGUARDANDO_COMPRA', title: 'Aguardando Compra', shortTitle: 'Compração', color: '#f59e0b', dot: 'bg-amber-400' },
  { id: 'MATERIAIS_COMPRADOS', title: 'Materiais Comprados', shortTitle: 'Comprados', color: '#6366f1', dot: 'bg-indigo-400' },
  { id: 'EM_CORTE_MONTAGEM', title: 'Em Corte/Montagem', shortTitle: 'Corte/Mont.', color: '#f97316', dot: 'bg-orange-400' },
  { id: 'PRONTO_PARA_INSTALACAO', title: 'Pronto p/ Instalação', shortTitle: 'Pronto Inst.', color: '#3b82f6', dot: 'bg-blue-400' },
  { id: 'EM_INSTALACAO', title: 'Em Instalação', shortTitle: 'Instalação', color: '#2563eb', dot: 'bg-blue-600' },
  { id: 'CONCLUIDO_AGUARDANDO_PAGAMENTO', title: 'Aguardando Pagto', shortTitle: 'Pagamento', color: '#10b981', dot: 'bg-emerald-400' },
  { id: 'FINALIZADO', title: 'Finalizado', shortTitle: 'Finalizado', color: '#6b7280', dot: 'bg-neutral-400' },
];

export const KanbanPage: React.FC = () => {
  const [data, setData] = useState<Record<string, any[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorOrderId, setErrorOrderId] = useState<string | null>(null);
  const [activeMobileCol, setActiveMobileCol] = useState<string>('ALL');
  const [movingOrder, setMovingOrder] = useState<{ id: string; currentStatus: string } | null>(null);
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

  const moveStatus = async (orderId: string, sourceCol: string, targetCol: string) => {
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
      [targetCol]: targetItems,
    }));
    setMovingOrder(null);

    try {
      await api.put(`/orders/${orderId}/status`, { status: targetCol });
    } catch (error: any) {
      const msg = error.response?.data?.error || 'Erro ao atualizar status da Ordem de Serviço';

      if (msg.includes('ANTI-008')) {
        setErrorMessage(
          'Não é possível avançar para "Pronto para Instalação" sem concluir a lista de compras.\n\n' +
          'Clique em "Ir para Lista de Compras" para marcar os materiais como comprados e liberar esta etapa.'
        );
        setErrorOrderId(orderId);
      } else {
        setErrorMessage(msg);
        setErrorOrderId(null);
      }

      fetchKanban(); // Reverter otimismo
    }
  };

  const handleDragStart = (e: React.DragEvent, orderId: string, sourceCol: string) => {
    e.dataTransfer.setData('orderId', orderId);
    e.dataTransfer.setData('sourceCol', sourceCol);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverCol(colId);
  };

  const handleDragLeave = () => {
    setDragOverCol(null);
  };

  const handleDrop = async (e: React.DragEvent, targetCol: string) => {
    e.preventDefault();
    setDragOverCol(null);
    const orderId = e.dataTransfer.getData('orderId');
    const sourceCol = e.dataTransfer.getData('sourceCol');
    await moveStatus(orderId, sourceCol, targetCol);
  };

  if (isLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center min-h-[calc(100vh-64px)]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-blue-500"></div>
      </div>
    );
  }

  const visibleColumns = activeMobileCol === 'ALL'
    ? COLUMNS
    : COLUMNS.filter(c => c.id === activeMobileCol);

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col p-3 md:p-6 overflow-hidden max-w-[1700px] mx-auto w-full space-y-3">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shrink-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <LayoutGrid className="text-blue-600" size={24} />
            Quadro de Produção
          </h1>
          <p className="text-neutral-500 text-xs sm:text-sm mt-0.5">
            Acompanhe o fluxo da obra. Toque em "Mover" ou arraste entre as etapas.
          </p>
        </div>

        {/* Mobile Column Quick Filter (Mobile Only) */}
        <div className="md:hidden w-full overflow-x-auto pb-1 scrollbar-none flex gap-1.5 shrink-0">
          <button
            onClick={() => setActiveMobileCol('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors min-h-[36px] ${
              activeMobileCol === 'ALL'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
            }`}
          >
            Todas Colunas
          </button>
          {COLUMNS.map(col => {
            const count = (data[col.id] || []).length;
            const isSelected = activeMobileCol === col.id;
            return (
              <button
                key={col.id}
                onClick={() => setActiveMobileCol(col.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all min-h-[44px] active:scale-95 ${
                  isSelected
                    ? 'bg-neutral-900 text-white shadow-sm'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: col.color }} />
                <span>{col.shortTitle}</span>
                <span className="bg-white/20 px-1.5 py-0.2 rounded-full text-[10px] font-bold">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Kanban Columns Container with Gradient indicator */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 h-full overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-thin">
          <div className="flex gap-3 h-full min-w-max items-start">
            {visibleColumns.map(col => {
              const cards = data[col.id] || [];
              const isDragTarget = dragOverCol === col.id;
              const isWaitingPurchase = col.id === 'AGUARDANDO_COMPRA';

              return (
                <div
                  key={col.id}
                  className={`w-[290px] sm:w-[310px] snap-center shrink-0 rounded-xl border flex flex-col max-h-full transition-all duration-200 ${
                    isDragTarget
                      ? 'border-blue-400 bg-blue-50/50 shadow-md scale-[1.01]'
                      : 'border-neutral-200 bg-neutral-100/70'
                  }`}
                  onDragOver={(e) => handleDragOver(e, col.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, col.id)}
                >
                  {/* Column Header */}
                  <div className="p-3 border-b border-neutral-200 flex justify-between items-center bg-white/80 rounded-t-xl shrink-0">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: col.color }}
                      />
                      <span className="font-bold text-neutral-800 text-xs uppercase tracking-wider leading-tight">{col.title}</span>
                    </div>
                    <span className="bg-white border border-neutral-200 text-neutral-700 text-xs px-2 py-0.5 rounded-full font-bold shadow-sm">
                      {cards.length}
                    </span>
                  </div>

                  {/* Cards List */}
                  <div className="p-2.5 flex-1 overflow-y-auto space-y-2.5">
                    {cards.length === 0 && (
                      <div className="h-16 rounded-lg border-2 border-dashed border-neutral-200 flex items-center justify-center">
                        <p className="text-neutral-400 text-xs font-medium">Nenhuma OS nesta etapa</p>
                      </div>
                    )}
                    {cards.map(order => (
                      <div
                        key={order.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, order.id, col.id)}
                        className="bg-white p-3.5 rounded-xl shadow-sm border border-neutral-200 hover:border-blue-300 hover:shadow-md transition-all group select-none"
                      >
                        {/* Card Header */}
                        <div className="flex justify-between items-start mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <GripVertical size={14} className="text-neutral-300 group-hover:text-neutral-400 -ml-1 shrink-0 hidden sm:block" />
                            <span className="font-bold text-neutral-900 text-sm tracking-tight">OS {formatBudgetNumber(order.number, order.id)}</span>
                          </div>
                          <span className="text-[10px] font-semibold text-neutral-500 bg-neutral-100 px-1.5 py-0.5 rounded">
                            {new Date(order.created_at).toLocaleDateString('pt-BR')}
                          </span>
                        </div>

                        {/* Client & Total */}
                        <div className="mb-2.5">
                          <p className="text-xs font-bold text-neutral-800 truncate" title={order.client_name}>
                            {order.client_code && (
                              <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-1 py-0.5 rounded border border-blue-100 mr-1">
                                {formatClientCode(order.client_code, order.client_id)}
                              </span>
                            )}
                            {order.client_name?.split(' ')[0]} {order.client_name?.split(' ')[1] || ''}
                          </p>
                          <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                            {formatCurrency(order.total)}
                          </p>
                        </div>

                        {/* Actions Row */}
                        <div className="border-t border-neutral-100 pt-2.5 flex items-center justify-between gap-2 flex-wrap">
                          {/* Botão de Mover Etapa (para Mobile/Touch) */}
                          <button
                            onClick={() => setMovingOrder({ id: order.id, currentStatus: col.id })}
                            className="px-3 py-2 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl flex items-center gap-1.5 min-h-[44px] active:scale-95 transition-all"
                            title="Mover de etapa"
                          >
                            <ArrowRightLeft size={14} />
                            Mover
                          </button>

                          {/* Lista de Compras Button */}
                          {isWaitingPurchase ? (
                            <button
                              onClick={() => navigate(`/production/${order.id}/purchase-list`)}
                              className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 px-3 py-2 rounded-xl min-h-[44px] active:scale-95 transition-all shadow-sm"
                            >
                              <ShoppingCart size={14} />
                              Lista
                            </button>
                          ) : (
                            <button
                              onClick={() => navigate(`/production/${order.id}/purchase-list`)}
                              className="p-2.5 text-neutral-600 hover:text-neutral-900 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center active:scale-95 transition-all"
                              title="Ver Lista de Compras"
                            >
                              <ClipboardList size={16} />
                            </button>
                          )}

                          {/* Botão Ver OS */}
                          <button
                            onClick={() => navigate(`/budgets/${order.budget_id}`)}
                            className="px-3 py-2 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl flex items-center gap-1.5 min-h-[44px] active:scale-95 transition-all"
                            title="Ver Orçamento"
                          >
                            <ExternalLink size={12} />
                            OS
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scroll right visual indicator on mobile */}
        <div className="absolute right-0 top-0 bottom-4 w-6 bg-gradient-to-l from-neutral-100 to-transparent pointer-events-none md:hidden" />
      </div>

      {/* Modal Touch para Mover Etapa (Solução para Celular) */}
      {movingOrder && (
        <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full sm:max-w-md max-h-[85vh] overflow-y-auto p-5 animate-in fade-in slide-in-from-bottom duration-200">
            <h3 className="text-base font-bold text-neutral-900 mb-1">Mover Ordem de Serviço</h3>
            <p className="text-xs text-neutral-500 mb-4">Selecione a nova etapa de produção para esta OS:</p>

            <div className="space-y-2 mb-4">
              {COLUMNS.map(col => {
                const isCurrent = col.id === movingOrder.currentStatus;
                return (
                  <button
                    key={col.id}
                    disabled={isCurrent}
                    onClick={() => moveStatus(movingOrder.id, movingOrder.currentStatus, col.id)}
                    className={`w-full p-3 rounded-xl border text-left text-xs font-bold flex items-center justify-between transition-all min-h-[44px] ${
                      isCurrent
                        ? 'bg-neutral-100 border-neutral-300 text-neutral-400 cursor-not-allowed'
                        : 'bg-white border-neutral-200 hover:border-blue-500 hover:bg-blue-50 text-neutral-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: col.color }} />
                      <span>{col.title}</span>
                    </div>
                    {isCurrent ? (
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400">(Etapa Atual)</span>
                    ) : (
                      <span className="text-blue-600 font-bold">Avançar →</span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setMovingOrder(null)}
              className="w-full py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold text-xs rounded-xl min-h-[44px] transition-colors"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* ANTI-008 Error Modal */}
      <ErrorModal
        isOpen={Boolean(errorMessage)}
        title="Lista de Compras Pendente"
        message={errorMessage || ''}
        showRuleBadge={Boolean(errorMessage?.includes('ANTI-008') || errorOrderId)}
        onClose={() => {
          setErrorMessage(null);
          setErrorOrderId(null);
        }}
        actionLabel={errorOrderId ? 'Ir para Lista de Compras' : undefined}
        onAction={errorOrderId ? () => navigate(`/production/${errorOrderId}/purchase-list`) : undefined}
      />
    </div>
  );
};

