import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ErrorModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

export const ErrorModal: React.FC<ErrorModalProps> = ({
  isOpen,
  title = 'Regra do Sistema Exigida',
  message,
  onClose,
  actionLabel,
  onAction,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-neutral-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl border-l-4 border-red-500 max-w-md w-full p-6 overflow-hidden relative animate-in fade-in zoom-in-95 duration-200">
        
        {/* Botão fechar (X) */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-600 transition-colors p-1 rounded-lg hover:bg-neutral-100"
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
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 mt-1 inline-block">
              Bloqueio de Regra (ANTI-008 / Validação)
            </span>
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
              className="px-4 py-2.5 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
            >
              {actionLabel}
            </button>
          )}
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-sm font-semibold rounded-lg transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
