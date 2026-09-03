import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ErrorModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
  /** Se verdadeiro, exibe o badge "ANTI-008" (para erros de regra de negócio específicos) */
  showRuleBadge?: boolean;
}

export const ErrorModal: React.FC<ErrorModalProps> = ({
  isOpen,
  title = 'Atenção',
  message,
  onClose,
  actionLabel,
  onAction,
  showRuleBadge = false,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl border-l-4 border-red-500 max-w-md w-full max-h-[85vh] overflow-y-auto p-6 relative animate-in fade-in zoom-in-95 duration-200">
        
        {/* Botão fechar (X) */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-neutral-400 hover:text-neutral-600 transition-colors p-2 rounded-lg hover:bg-neutral-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          title="Fechar"
        >
          <X size={20} />
        </button>

        {/* Header Icon */}
        <div className="flex items-start gap-4 mb-4">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0 shadow-sm">
            <AlertTriangle size={26} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-neutral-900 tracking-tight">{title}</h3>
            {showRuleBadge && (
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 mt-1 inline-block">
                Bloqueio de Regra do Sistema
              </span>
            )}
          </div>
        </div>

        {/* Mensagem */}
        <div className="bg-neutral-50 rounded-lg p-4 border border-neutral-200/80 mb-6">
          <p className="text-sm text-neutral-700 leading-relaxed font-medium">
            {message}
          </p>
        </div>

        {/* Ações */}
        <div className="flex justify-end gap-3">
          {actionLabel && onAction && (
            <button
              onClick={() => {
                onAction();
                onClose();
              }}
              className="px-4 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-xl hover:bg-primary-700 active:scale-95 transition-all shadow-sm min-h-[44px]"
            >
              {actionLabel}
            </button>
          )}
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-sm font-semibold rounded-xl active:scale-95 transition-all min-h-[44px]"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
