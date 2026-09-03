import React, { useState } from 'react';
import { AlertTriangle, Check, Pencil, X, ThumbsUp, ThumbsDown } from 'lucide-react';
import { BudgetItem, budgetService } from '../../services/budgetService';

export const formatBRL = (val: number): string => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
};

interface BudgetReviewProps {
  items?: BudgetItem[];
  onAdjust: (item: BudgetItem, unit_price: number) => Promise<void>;
}

type FeedbackType = 'accepted' | 'adjusted' | 'rejected';

const feedbackLabel: Record<FeedbackType, string> = {
  accepted: 'Aceitar este preço sugerido',
  adjusted: 'Ajustar o preço',
  rejected: 'Rejeitar este preço sugerido',
};

export const BudgetReview: React.FC<BudgetReviewProps> = ({ items = [], onAdjust }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedbackDone, setFeedbackDone] = useState<Record<string, FeedbackType>>({});

  const suggestedItems = items.filter((i) => i.ai_suggested);

  if (suggestedItems.length === 0) return null;

  const startEdit = (item: BudgetItem) => {
    setEditingId(item.id || null);
    setEditValue(String(item.unit_price));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditValue('');
  };

  const saveEdit = async (item: BudgetItem) => {
    const price = parseFloat(editValue);
    if (Number.isNaN(price) || price < 0) {
      alert('Informe um preço unitário válido.');
      return;
    }
    setSavingId(item.id || null);
    try {
      await onAdjust(item, price);
      // O backend registra o feedback 'adjusted' automaticamente ao salvar o item.
      setEditingId(null);
      setEditValue('');
    } catch (e: any) {
      alert(e?.response?.data?.error || e?.message || 'Erro ao ajustar o preço.');
    } finally {
      setSavingId(null);
    }
  };

  const sendFeedback = async (item: BudgetItem, type: FeedbackType, finalPrice?: number) => {
    if (!item.id || !item.ai_log_id) return;
    try {
      await budgetService.sendAIFeedback({
        log_id: item.ai_log_id,
        item_id: item.id,
        feedback_type: type,
        final_price: finalPrice ?? item.unit_price,
      });
      setFeedbackDone((prev) => ({ ...prev, [item.id!]: type }));
    } catch (e) {
      // Feedback não bloqueia a ação principal.
      console.error('Falha ao registrar feedback da IA', e);
    }
  };

  const handleAccept = async (item: BudgetItem) => {
    setSavingId(item.id || null);
    try {
      await onAdjust(item, item.unit_price);
      await sendFeedback(item, 'accepted');
    } catch (e: any) {
      alert(e?.response?.data?.error || e?.message || 'Erro ao aceitar o preço.');
    } finally {
      setSavingId(null);
    }
  };

  const handleReject = async (item: BudgetItem) => {
    if (!window.confirm('Rejeitar este preço sugerido pela IA?')) return;
    setSavingId(item.id || null);
    try {
      await sendFeedback(item, 'rejected');
      setFeedbackDone((prev) => ({ ...prev, [item.id!]: 'rejected' }));
    } catch (e) {
      alert('Erro ao rejeitar o preço.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="bg-amber-50 border border-amber-200 p-5 rounded-xl shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="text-amber-600 shrink-0" size={20} />
        <h3 className="text-amber-800 font-bold text-sm">
          Revisar preços sugeridos pela IA
        </h3>
        <span className="ml-auto text-xs bg-amber-200/60 text-amber-900 font-semibold px-2.5 py-1 rounded-full">
          {suggestedItems.length} item(ns)
        </span>
      </div>

      <p className="text-xs text-amber-700 mb-4 -mt-1">
        Seu feedback treina a IA para sugerir preços mais precisos da próxima vez.
      </p>

      <ul className="space-y-2.5">
        {suggestedItems.map((item) => {
          const isEditing = editingId === item.id;
          const isSaving = savingId === item.id;
          const done = feedbackDone[item.id || ''];
          const key = item.id || `${item.description}-${item.unit_price}`;
          return (
            <li key={key} className="bg-white border border-amber-200 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm text-neutral-800 font-medium">{item.description}</span>
                  <span className="text-[10px] bg-amber-100 text-amber-800 font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border border-amber-300">
                    🤖 Preço sugerido
                  </span>
                  {done && (
                    <span className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                      done === 'accepted' ? 'bg-emerald-100 text-emerald-700'
                      : done === 'adjusted' ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                    }`}>
                      {done === 'accepted' ? '✓ Aceito' : done === 'adjusted' ? '✏️ Ajustado' : '✓ Rejeitado'}
                    </span>
                  )}
                </div>
                <div className="text-xs text-neutral-500 mt-1">
                  Qtd: <strong>{item.quantity} {item.unit}</strong>
                </div>
              </div>

              {isEditing ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    autoFocus
                    className="w-32 bg-white border border-amber-300 text-right rounded-lg px-3 py-1.5 text-sm font-semibold text-neutral-900 focus:ring-amber-500 focus:border-amber-500"
                  />
                  <button
                    onClick={() => saveEdit(item)}
                    disabled={isSaving}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg p-2"
                    title="Confirmar"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="bg-neutral-100 hover:bg-neutral-200 text-neutral-600 rounded-lg p-2"
                    title="Cancelar"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-bold text-neutral-900 whitespace-nowrap">{formatBRL(item.unit_price)}</span>

                  <button
                    onClick={() => handleAccept(item)}
                    disabled={isSaving || !!done}
                    title={feedbackLabel.accepted}
                    className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-100 hover:bg-emerald-200 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40"
                  >
                    <ThumbsUp size={14} />
                    Aceitar
                  </button>

                  <button
                    onClick={() => startEdit(item)}
                    disabled={!!done}
                    className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-900 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40"
                  >
                    <Pencil size={14} />
                    Ajustar
                  </button>

                  <button
                    onClick={() => handleReject(item)}
                    disabled={isSaving || !!done}
                    title={feedbackLabel.rejected}
                    className="flex items-center gap-1.5 text-xs font-semibold text-red-700 hover:text-red-900 bg-red-100 hover:bg-red-200 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-40"
                  >
                    <ThumbsDown size={14} />
                    Rejeitar
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};