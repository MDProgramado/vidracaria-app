import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, X, Calendar, Clock } from 'lucide-react';

interface BudgetApprovalModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  hasMeasurement?: boolean;
  isApproving?: boolean;
  dueDate: string;
  onDueDateChange: (date: string) => void;
}

// Helper: add N days to today → YYYY-MM-DD
function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const SHORTCUTS = [
  { label: '+7d',  days: 7  },
  { label: '+15d', days: 15 },
  { label: '+30d', days: 30 },
  { label: '+60d', days: 60 },
  { label: '+90d', days: 90 },
];

export const BudgetApprovalModal: React.FC<BudgetApprovalModalProps> = ({
  isOpen,
  onConfirm,
  onCancel,
  hasMeasurement = false,
  isApproving = false,
  dueDate,
  onDueDateChange,
}) => {
  const [daysInput, setDaysInput] = useState('');

  if (!isOpen) return null;

  const handleDaysInput = (val: string) => {
    setDaysInput(val);
    const n = parseInt(val, 10);
    if (!isNaN(n) && n > 0) {
      onDueDateChange(addDays(n));
    }
  };

  const handleShortcut = (days: number) => {
    setDaysInput(String(days));
    onDueDateChange(addDays(days));
  };

  const formattedDate = dueDate
    ? new Date(dueDate + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    : null;  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-neutral-900/50 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto border border-neutral-200 flex flex-col my-auto">

        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 bg-neutral-50/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 rounded-xl text-emerald-600">
              <CheckCircle size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-900">Aprovar Orçamento</h3>
              <p className="text-xs text-neutral-500">Gerar Ordem de Serviço e definir prazo</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="text-neutral-400 hover:text-neutral-600 p-2 rounded-lg hover:bg-neutral-100 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-5 flex-1 overflow-y-auto">
          {hasMeasurement && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-amber-800 text-xs">
              <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600" />
              <span>Atenção: Existe uma medição técnica pendente para este orçamento.</span>
            </div>
          )}

          {/* Due Date Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Calendar size={15} className="text-blue-600" />
              <span className="text-sm font-bold text-neutral-800">Data de Vencimento da OS</span>
              <span className="text-xs text-neutral-400 font-normal">(opcional)</span>
            </div>

            {/* Shortcut buttons */}
            <div className="flex flex-wrap gap-2">
              {SHORTCUTS.map(s => (
                <button
                  key={s.days}
                  type="button"
                  onClick={() => handleShortcut(s.days)}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-all min-h-[44px] flex items-center justify-center ${
                    daysInput === String(s.days)
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-blue-700 border-blue-200 hover:bg-blue-50'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Days input + Date picker side by side */}
            <div className="flex gap-2 items-center">
              <div className="relative flex-shrink-0">
                <input
                  type="number"
                  min="1"
                  max="365"
                  placeholder="dias"
                  value={daysInput}
                  onChange={e => handleDaysInput(e.target.value)}
                  className="w-20 px-3 py-2.5 border border-neutral-200 rounded-xl text-sm text-neutral-900 text-center font-bold focus:ring-blue-500 focus:border-blue-500 bg-neutral-50 min-h-[44px]"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-neutral-400 pointer-events-none">d</span>
              </div>

              <span className="text-neutral-400 text-sm">ou</span>

              <input
                type="date"
                value={dueDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={e => {
                  onDueDateChange(e.target.value);
                  setDaysInput('');
                }}
                className="flex-1 px-3 py-2.5 border border-neutral-200 rounded-xl text-sm text-neutral-900 focus:ring-blue-500 focus:border-blue-500 bg-white min-h-[44px]"
              />
            </div>

            {/* Human-readable date preview */}
            {formattedDate ? (
              <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
                <Clock size={13} className="text-blue-500 shrink-0" />
                <span className="text-xs text-blue-800 font-medium capitalize">{formattedDate}</span>
              </div>
            ) : (
              <p className="text-xs text-neutral-400 italic">
                Nenhuma data definida — o prazo será calculado pela condição de pagamento do orçamento.
              </p>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-3 px-4 sm:px-5 py-4 border-t border-neutral-100 bg-neutral-50/60 shrink-0">
          <button
            onClick={onCancel}
            disabled={isApproving}
            className="px-4 py-2.5 text-sm font-medium text-neutral-700 bg-white border border-neutral-200 rounded-xl hover:bg-neutral-50 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={isApproving}
            className="px-5 py-2.5 text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm flex items-center justify-center gap-2 min-h-[44px]"
          >
            <CheckCircle size={15} />
            {isApproving ? 'Processando...' : 'Confirmar Aprovação'}
          </button>
        </div>
      </div>
    </div>
  );
};
