import React from 'react';
import { AlertTriangle, CheckCircle, X } from 'lucide-react';

interface BudgetApprovalModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  hasMeasurement?: boolean;
  isApproving?: boolean;
}

export const BudgetApprovalModal: React.FC<BudgetApprovalModalProps> = ({
  isOpen,
  onConfirm,
  onCancel,
  hasMeasurement = false,
  isApproving = false
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-neutral-200 space-y-4 relative">
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-600"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-3">
          <div className="p-3 bg-primary-50 rounded-full text-primary-600">
            <CheckCircle size={24} />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-neutral-900">Aprovar Orçamento</h3>
            <p className="text-sm text-neutral-500">Deseja aprovar este orçamento e gerar a Ordem de Serviço (OS)?</p>
          </div>
        </div>

        {hasMeasurement && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg flex items-start gap-2 text-yellow-800 text-xs">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-yellow-600" />
            <span>Atenção: Existe uma medição técnica pendente para este orçamento.</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            onClick={onCancel}
            disabled={isApproving}
            className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={isApproving}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
          >
            {isApproving ? 'Processando...' : 'Confirmar Aprovação'}
          </button>
        </div>
      </div>
    </div>
  );
};
