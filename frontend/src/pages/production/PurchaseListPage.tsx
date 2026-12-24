import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, CheckCircle2, Circle, MessageCircle,
  ShoppingCart, Box, PenTool, ClipboardList, CheckCheck,
  AlertCircle, RefreshCcw
} from 'lucide-react';
import { ErrorModal } from '../../components/shared/ErrorModal';
import { SuccessModal } from '../../components/shared/SuccessModal';
import { formatBudgetNumber } from '../../utils/formatters';

interface PurchaseItem {
  id: string;
  product_name: string;
  quantity: number;
  unit: string;
  is_glass: boolean;
  glass_thickness?: number;
  glass_category?: string;
}

interface PurchaseList {
  id: string;
  order_id: string;
  order_number?: number;
  client_name?: string;
  order_status?: string;
  sent_at?: string;
  purchased_at?: string;
  items: PurchaseItem[];
}

export const PurchaseListPage: React.FC = () => {
  const { id, orderId } = useParams<{ id?: string; orderId?: string }>(); // Order ID
  const targetId = orderId || id;
  const navigate = useNavigate();

  const [list, setList] = useState<PurchaseList | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Checkboxes individuais por item (in-memory)
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set());

  const fetchList = useCallback(async () => {
    if (!targetId) return;
    setIsLoading(true);
    try {
      const res = await api.get(`/orders/${targetId}/purchase-list`);
      const data: PurchaseList = res.data;
      setList(data);

      // Se já está marcado como comprado, pré-marcar todos os checkboxes
      if (data.purchased_at && data.items) {
        setCheckedItems(new Set(data.items.map(i => i.id)));
      }
    } catch (err: any) {
      if (err.response?.status === 404) {
        // Lista não existe — oferecer geração
        setList(null);
      } else {
        setErrorMessage('Erro ao buscar lista de compras: ' + (err.response?.data?.error || err.message));
      }
    } finally {
      setIsLoading(false);
    }
  }, [targetId]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const handleGenerate = async () => {
    if (!targetId) return;
    setIsGenerating(true);
    try {
      const res = await api.post(`/orders/${targetId}/purchase-list`, {});
      setList(res.data);
      setCheckedItems(new Set());
    } catch (err: any) {
      setErrorMessage('Erro ao gerar lista de compras: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    if (!targetId) return;
    if (!confirm('Isso irá regenerar a lista a partir dos itens do orçamento. Continuar?')) return;
    setIsGenerating(true);
    try {
      const res = await api.post(`/orders/${targetId}/purchase-list`, {});
      setList(res.data);
      setCheckedItems(new Set());
    } catch (err: any) {
      setErrorMessage('Erro ao regenerar lista: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleItem = (itemId: string) => {
    if (list?.purchased_at) return; // Já comprado, não pode desmarcar
    setCheckedItems(prev => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (!list?.items) return;
    if (list.purchased_at) return;
    const allIds = list.items.map(i => i.id);
    const allChecked = allIds.every(id => checkedItems.has(id));
    if (allChecked) {
      setCheckedItems(new Set());
    } else {
      setCheckedItems(new Set(allIds));
    }
  };

  const handleConfirmPurchase = async () => {
    if (!list || !targetId) return;
    const allChecked = list.items.every(i => checkedItems.has(i.id));
    if (!allChecked) {
      setErrorMessage('Marque todos os itens como comprados antes de confirmar.');
      return;
    }

    setIsConfirming(true);
    try {
      await api.put(`/orders/${targetId}/purchase-list/status`, { action: 'purchased' });
      setSuccessMessage(
        `Todos os materiais foram marcados como comprados!\n\nA OS ${formatBudgetNumber(list.order_number, list.order_id)} foi automaticamente avançada para "Materiais Comprados". Agora pode prosseguir para o corte e montagem.`
      );
      fetchList();
    } catch (err: any) {
      setErrorMessage('Erro ao confirmar compra: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsConfirming(false);
    }
  };

  const sendWhatsApp = () => {
    if (!list?.items) return;
    const glass = list.items.filter(i => i.is_glass);
    const acc = list.items.filter(i => !i.is_glass);

    let text = `*📋 Lista de Compras — OS ${formatBudgetNumber(list.order_number, list.order_id)}*\n`;
    if (list.client_name) text += `Cliente: ${list.client_name}\n`;
    text += `\n`;

    if (glass.length > 0) {
      text += `*🔲 VIDROS:*\n`;
      glass.forEach(g => {
        const plates = Math.ceil(g.quantity / 5);
        text += `• ${g.product_name}: ${Number(g.quantity).toFixed(2)} m² → ${plates} chapa(s)\n`;
      });
      text += `\n`;
    }

    if (acc.length > 0) {
      text += `*🔩 ACESSÓRIOS:*\n`;
      acc.forEach(a => {
        text += `• ${a.product_name}: ${a.quantity} ${a.unit}\n`;
      });
    }

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  // ── Estados de carregamento e vazio ──────────────────────────────────────

  if (isLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-t-2 border-blue-500"></div>
          <p className="text-neutral-500 text-sm font-medium">Carregando lista de materiais…</p>
        </div>
      </div>
    );
  }

  // Lista ainda não foi gerada
  if (!list) {
    return (
      <div className="max-w-lg mx-auto mt-16 text-center px-4">
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-10 flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center">
            <ClipboardList size={32} className="text-blue-600" />
          </div>
          <h2 className="text-xl font-bold text-neutral-900">Lista de Compras Não Gerada</h2>
          <p className="text-neutral-500 text-sm leading-relaxed">
            A lista de materiais ainda não foi gerada para esta OS. Clique abaixo para criar automaticamente a partir dos itens do orçamento.
          </p>
          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="mt-2 flex items-center gap-2 bg-blue-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-60 shadow-sm"
          >
            {isGenerating ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            ) : (
              <ClipboardList size={20} />
            )}
            Gerar Lista de Materiais
          </button>
          <button
            onClick={() => navigate('/kanban')}
            className="text-sm text-neutral-500 hover:text-neutral-700 transition-colors"
          >
            ← Voltar ao Kanban
          </button>
        </div>
      </div>
    );
  }

  const glassItems = list.items.filter(i => i.is_glass);
  const accItems = list.items.filter(i => !i.is_glass);
  const totalItems = list.items.length;
  const checkedCount = list.items.filter(i => checkedItems.has(i.id)).length;
  const allChecked = totalItems > 0 && checkedCount === totalItems;
  const progressPercent = totalItems > 0 ? Math.round((checkedCount / totalItems) * 100) : 0;
  const alreadyPurchased = Boolean(list.purchased_at);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8">

      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <button
            onClick={() => navigate('/kanban')}
            className="flex items-center gap-1.5 text-neutral-500 hover:text-neutral-900 transition-colors mb-3 text-sm font-medium"
          >
            <ChevronLeft size={18} />
            Voltar ao Kanban
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center border border-blue-200">
              <ClipboardList size={22} className="text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-neutral-900 tracking-tight leading-tight">
                Lista de Compras
              </h1>
              <p className="text-neutral-500 text-sm mt-0.5">
                OS <span className="font-bold text-neutral-700">{formatBudgetNumber(list.order_number, list.order_id)}</span>
                {list.client_name && (
                  <> · <span className="font-medium text-neutral-600">{list.client_name}</span></>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <button
            onClick={handleRegenerate}
            disabled={isGenerating || alreadyPurchased}
            className="flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-700 bg-white border border-neutral-200 hover:border-neutral-300 px-3 py-2 rounded-lg transition-colors disabled:opacity-40"
            title="Regenerar lista a partir do orçamento"
          >
            <RefreshCcw size={14} />
            Regenerar
          </button>
          <button
            onClick={sendWhatsApp}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
          >
            <MessageCircle size={16} />
            WhatsApp
          </button>
        </div>
      </div>

      {/* ── Banner: Comprado ─────────────────────────────────────────── */}
      {alreadyPurchased && (
        <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-xl flex gap-4 items-start shadow-sm">
          <CheckCircle2 className="text-emerald-500 shrink-0 mt-0.5" size={22} />
          <div>
            <p className="text-emerald-800 font-bold text-sm">Materiais confirmados como comprados</p>
            <p className="text-emerald-700 text-xs mt-1 font-medium">
              Registrado em {new Date(list.purchased_at!).toLocaleString('pt-BR')} · A OS avançou para "Materiais Comprados" e a trava ANTI-008 foi liberada.
            </p>
          </div>
        </div>
      )}

      {/* ── Barra de Progresso ──────────────────────────────────────── */}
      {!alreadyPurchased && (
        <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-5">
          <div className="flex justify-between items-center mb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart size={18} className="text-neutral-500" />
              <span className="font-semibold text-neutral-800 text-sm">Progresso da Compra</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-neutral-700">
                <span className={allChecked ? 'text-emerald-600' : 'text-blue-600'}>{checkedCount}</span>
                <span className="text-neutral-400"> / {totalItems}</span>
              </span>
              <button
                onClick={toggleAll}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-md transition-colors"
              >
                {allChecked ? 'Desmarcar todos' : 'Marcar todos'}
              </button>
            </div>
          </div>

          <div className="w-full bg-neutral-100 rounded-full h-2.5 overflow-hidden">
            <div
              className="h-2.5 rounded-full transition-all duration-500"
              style={{
                width: `${progressPercent}%`,
                backgroundColor: allChecked ? '#10b981' : '#3b82f6'
              }}
            />
          </div>

          <p className="text-xs text-neutral-500 mt-2 font-medium">
            {allChecked
              ? '✅ Todos os itens marcados! Clique em "Confirmar Compra" para avançar a OS.'
              : `Marque cada item conforme for comprando. ${totalItems - checkedCount} restante(s).`}
          </p>
        </div>
      )}

      {/* ── Alerta: sem itens ───────────────────────────────────────── */}
      {totalItems === 0 && (
        <div className="bg-amber-50 border border-amber-200 p-5 rounded-xl flex gap-3 items-start">
          <AlertCircle size={20} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-amber-800 font-semibold text-sm">Lista sem itens</p>
            <p className="text-amber-700 text-xs mt-1">O orçamento não possui itens de vidro ou acessório cadastrados. Verifique o orçamento ou clique em "Regenerar".</p>
          </div>
        </div>
      )}

      {/* ── Tabela: Vidros ──────────────────────────────────────────── */}
      {glassItems.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
          <div className="border-b border-neutral-200 px-6 py-4 flex items-center gap-2 bg-neutral-50/60">
            <Box size={18} className="text-blue-600" />
            <h2 className="font-bold text-neutral-900 text-sm tracking-tight">Vidros</h2>
            <span className="text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md ml-1">
              +10% margem de perda aplicada
            </span>
          </div>

          <div className="divide-y divide-neutral-100">
            {glassItems.map(item => {
              const isChecked = checkedItems.has(item.id);
              const plates = Math.ceil(item.quantity / 5);
              return (
                <div
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className={`flex items-center gap-4 px-6 py-4 transition-all cursor-pointer group ${
                    isChecked
                      ? 'bg-emerald-50/40 hover:bg-emerald-50/60'
                      : 'hover:bg-neutral-50'
                  } ${alreadyPurchased ? 'cursor-default' : ''}`}
                >
                  {/* Checkbox */}
                  <div className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center transition-all border-2 ${
                    isChecked
                      ? 'bg-emerald-500 border-emerald-500'
                      : 'border-neutral-300 group-hover:border-blue-400'
                  }`}>
                    {isChecked && <CheckCheck size={13} className="text-white" strokeWidth={3} />}
                  </div>

                  {/* Nome */}
                  <div className="flex-1 min-w-0">
                    <p className={`font-semibold text-sm truncate transition-colors ${
                      isChecked ? 'text-neutral-400 line-through' : 'text-neutral-800'
                    }`}>
                      {item.product_name}
                    </p>
                    <p className="text-xs text-neutral-400 mt-0.5">Vidro · {item.glass_category} · {item.glass_thickness}mm</p>
                  </div>

                  {/* m² */}
                  <div className="text-right shrink-0">
                    <p className="font-bold text-neutral-700 text-sm">{Number(item.quantity).toFixed(2)} m²</p>
                    <p className="text-xs text-blue-600 font-semibold mt-0.5">{plates} chapa{plates !== 1 ? 's' : ''}</p>
                  </div>

                  {/* Badge comprado */}
                  {isChecked && (
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                      Comprado
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Tabela: Acessórios ──────────────────────────────────────── */}
      {accItems.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
          <div className="border-b border-neutral-200 px-6 py-4 flex items-center gap-2 bg-neutral-50/60">
            <PenTool size={18} className="text-blue-600" />
            <h2 className="font-bold text-neutral-900 text-sm tracking-tight">Acessórios / Ferragens</h2>
          </div>

          <div className="divide-y divide-neutral-100">
            {accItems.map(item => {
              const isChecked = checkedItems.has(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className={`flex items-center gap-4 px-6 py-4 transition-all cursor-pointer group ${
                    isChecked
                      ? 'bg-emerald-50/40 hover:bg-emerald-50/60'
                      : 'hover:bg-neutral-50'
                  } ${alreadyPurchased ? 'cursor-default' : ''}`}
                >
                  {/* Checkbox */}
                  <div className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center transition-all border-2 ${
                    isChecked
                      ? 'bg-emerald-500 border-emerald-500'
                      : 'border-neutral-300 group-hover:border-blue-400'
                  }`}>
                    {isChecked && <CheckCheck size={13} className="text-white" strokeWidth={3} />}
                  </div>

                  {/* Nome */}
                  <div className="flex-1 min-w-0">
                    <p className={`font-semibold text-sm truncate transition-colors ${
                      isChecked ? 'text-neutral-400 line-through' : 'text-neutral-800'
                    }`}>
                      {item.product_name}
                    </p>
                    <p className="text-xs text-neutral-400 mt-0.5">Acessório</p>
                  </div>

                  {/* Quantidade */}
                  <div className="text-right shrink-0">
                    <p className="font-bold text-neutral-700 text-sm">{item.quantity} <span className="font-normal text-neutral-400 text-xs">{item.unit}</span></p>
                  </div>

                  {/* Badge comprado */}
                  {isChecked && (
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200">
                      Comprado
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Botão Confirmar Compra ───────────────────────────────────── */}
      {!alreadyPurchased && totalItems > 0 && (
        <div className={`rounded-xl border-2 p-5 transition-all ${
          allChecked
            ? 'border-emerald-300 bg-emerald-50'
            : 'border-dashed border-neutral-200 bg-neutral-50/50'
        }`}>
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="flex-1">
              {allChecked ? (
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
                  <div>
                    <p className="font-bold text-emerald-800 text-sm">Tudo pronto para confirmar!</p>
                    <p className="text-emerald-700 text-xs mt-0.5">
                      A OS avançará automaticamente para "Materiais Comprados" e o ANTI-008 será liberado.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Circle size={20} className="text-neutral-300 shrink-0" />
                  <p className="text-neutral-500 text-sm font-medium">
                    Marque <span className="font-bold text-neutral-700">{totalItems - checkedCount} item(ns)</span> restante(s) para liberar a confirmação.
                  </p>
                </div>
              )}
            </div>
            <button
              onClick={handleConfirmPurchase}
              disabled={!allChecked || isConfirming}
              className={`flex items-center gap-2 font-bold px-6 py-3 rounded-xl shadow-sm transition-all text-sm whitespace-nowrap ${
                allChecked
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-neutral-200 text-neutral-400 cursor-not-allowed'
              } disabled:opacity-60`}
            >
              {isConfirming ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                <>
                  <CheckCheck size={20} />
                  Confirmar Compra
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── Modais ──────────────────────────────────────────────────── */}
      <ErrorModal
        isOpen={Boolean(errorMessage)}
        title="Atenção"
        message={errorMessage || ''}
        onClose={() => setErrorMessage(null)}
      />

      <SuccessModal
        isOpen={Boolean(successMessage)}
        title="Compra Confirmada! ✅"
        message={successMessage || ''}
        onClose={() => {
          setSuccessMessage(null);
          navigate('/kanban');
        }}
        actionLabel="Ver Kanban"
        onAction={() => navigate('/kanban')}
      />
    </div>
  );
};
