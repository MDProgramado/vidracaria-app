import React from 'react';
import { ChevronLeft, Edit2, Download, MessageCircle, CheckCircle, XCircle } from 'lucide-react';

interface BudgetActionsBarProps {
  onBack: () => void;
  onSave: () => void;
  onPdf: () => void;
  onWhatsApp: () => void;
  onApprove: () => void;
  onReject: () => void;
  isGeneratingPdf?: boolean;
  isApproving?: boolean;
}

export const BudgetActionsBar: React.FC<BudgetActionsBarProps> = ({
  onBack,
  onSave,
  onPdf,
  onWhatsApp,
  onApprove,
  onReject,
  isGeneratingPdf = false,
  isApproving = false
}) => {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-neutral-500 hover:text-neutral-900 transition-colors"
      >
        <ChevronLeft size={20} />
        <span className="text-sm font-medium">Voltar</span>
      </button>

      <div className="flex flex-wrap gap-2">
        <button 
          onClick={onSave}
          className="flex items-center gap-2 bg-white border border-neutral-200 text-neutral-700 px-4 py-2 rounded-lg shadow-sm hover:bg-neutral-50 hover:text-neutral-900 transition-colors text-sm font-medium"
        >
          <Edit2 size={16} />
          Editar / Salvar
        </button>

        <button 
          onClick={onPdf}
          disabled={isGeneratingPdf}
          className="flex items-center gap-2 bg-neutral-900 text-white px-4 py-2 rounded-lg shadow-sm hover:bg-neutral-800 transition-colors text-sm font-medium disabled:opacity-50"
        >
          <Download size={16} />
          {isGeneratingPdf ? 'Gerando...' : 'PDF'}
        </button>

        <button 
          onClick={onWhatsApp}
          className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg shadow-sm hover:bg-emerald-700 transition-colors text-sm font-medium"
        >
          <MessageCircle size={16} />
          WhatsApp
        </button>

        <button 
          onClick={onApprove}
          disabled={isApproving}
          className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg shadow-sm hover:bg-primary-700 transition-colors text-sm font-medium disabled:opacity-50"
        >
          <CheckCircle size={16} />
          {isApproving ? 'Aprovando...' : 'Aprovar'}
        </button>

        <button 
          onClick={onReject}
          className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg shadow-sm hover:bg-red-100 transition-colors text-sm font-medium"
        >
          <XCircle size={16} />
          Recusar
        </button>
      </div>
    </div>
  );
};
