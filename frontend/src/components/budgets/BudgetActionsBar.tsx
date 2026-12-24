import React from 'react';
import { ChevronLeft, Edit2, Download, MessageCircle, CheckCircle, XCircle, Star, Trash2 } from 'lucide-react';

interface BudgetActionsBarProps {
  onBack: () => void;
  onSave: () => void;
  onPdf: () => void;
  onWhatsApp: () => void;
  onApprove: () => void;
  onReject: () => void;
  onDelete?: () => void;
  onSaveAsExample?: () => void;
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
  onDelete,
  onSaveAsExample,
  isGeneratingPdf = false,
  isApproving = false
}) => {
  return (
    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-neutral-600 hover:text-neutral-900 transition-colors p-2 rounded-lg hover:bg-neutral-100 min-h-[44px]"
      >
        <ChevronLeft size={20} />
        <span className="text-sm font-semibold">Voltar</span>
      </button>

      <div className="w-full relative">
        <div className="flex flex-wrap items-center gap-2 w-full max-w-full">
          {onSaveAsExample && (
            <button 
              onClick={onSaveAsExample}
              className="flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-800 px-3.5 py-2.5 rounded-xl shadow-sm hover:bg-amber-100 transition-colors text-xs sm:text-sm font-bold whitespace-nowrap min-h-[44px]"
              title="Salvar configurações deste orçamento como Exemplo de Sucesso na galeria"
            >
              <Star size={16} className="text-amber-600 fill-amber-500 shrink-0" />
              <span>Salvar como Exemplo</span>
            </button>
          )}

          <button 
            onClick={onSave}
            className="flex items-center gap-2 bg-white border border-neutral-200 text-neutral-700 px-4 py-2.5 rounded-xl shadow-sm hover:bg-neutral-50 hover:text-neutral-900 transition-colors text-xs sm:text-sm font-semibold whitespace-nowrap min-h-[44px]"
          >
            <Edit2 size={16} className="shrink-0" />
            <span>Editar / Salvar</span>
          </button>

          <button 
            onClick={onPdf}
            disabled={isGeneratingPdf}
            className="flex items-center gap-2 bg-neutral-900 text-white px-4 py-2.5 rounded-xl shadow-sm hover:bg-neutral-800 transition-colors text-xs sm:text-sm font-semibold whitespace-nowrap min-h-[44px] disabled:opacity-50"
            title="Visualizar Proposta Comercial em PDF oficial"
          >
            <Download size={16} className="shrink-0" />
            <span>{isGeneratingPdf ? 'Gerando...' : 'Visualizar PDF'}</span>
          </button>

          <button 
            onClick={onWhatsApp}
            className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-sm hover:bg-emerald-700 transition-colors text-xs sm:text-sm font-bold whitespace-nowrap min-h-[44px]"
          >
            <MessageCircle size={16} className="shrink-0" />
            <span>WhatsApp</span>
          </button>

          <button 
            onClick={onApprove}
            disabled={isApproving}
            className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2.5 rounded-xl shadow-sm hover:bg-primary-700 transition-colors text-xs sm:text-sm font-bold whitespace-nowrap min-h-[44px] disabled:opacity-50"
          >
            <CheckCircle size={16} className="shrink-0" />
            <span>{isApproving ? 'Aprovando...' : 'Aprovar'}</span>
          </button>

          <button 
            onClick={onReject}
            className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-xl shadow-sm hover:bg-red-100 transition-colors text-xs sm:text-sm font-bold whitespace-nowrap min-h-[44px]"
          >
            <XCircle size={16} className="shrink-0" />
            <span>Recusar</span>
          </button>

          {onDelete && (
            <button 
              onClick={onDelete}
              className="flex items-center gap-2 bg-red-600 text-white px-3.5 py-2.5 rounded-xl shadow-sm hover:bg-red-700 transition-colors text-xs sm:text-sm font-bold whitespace-nowrap min-h-[44px]"
              title="Excluir este orçamento definitivamente"
            >
              <Trash2 size={16} className="shrink-0" />
              <span>Excluir</span>
            </button>
          )}
        </div>
        <div className="absolute right-0 top-0 bottom-1 w-6 bg-gradient-to-l from-neutral-50 to-transparent pointer-events-none sm:hidden" />
      </div>
    </div>
  );
};
