import React from 'react';
import { Check, X, Image as ImageIcon } from 'lucide-react';
import { ImagemComLogin } from '../arquivos/ImagemComLogin';

export interface ImagePending {
  item_id: string;
  description: string;
  generated_image_url: string;
}

interface BudgetImageApprovalModalProps {
  isOpen: boolean;
  pendings: ImagePending[];
  isResolving: boolean;
  onApprove: (itemId: string) => void;
  onReject: (itemId: string) => void;
  onClose: () => void;
  onContinue: () => void;
}

export const BudgetImageApprovalModal: React.FC<BudgetImageApprovalModalProps> = ({
  isOpen,
  pendings,
  isResolving,
  onApprove,
  onReject,
  onClose,
  onContinue,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[85vh] flex flex-col">
        <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
          <h3 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
            <ImageIcon size={20} className="text-primary-600" />
            Aprovar imagens geradas
          </h3>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-700 p-1.5 rounded-lg hover:bg-neutral-100"
            aria-label="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <p className="text-sm text-neutral-600">
            As imagens simuladas abaixo estão prontas. Aprove as que devem ir para o PDF do orçamento
            ou descarte as que não ficaram boas. O orçamento só será exportado após a avaliação.
          </p>

          {pendings.map((pending) => (
            <div key={pending.item_id} className="border border-neutral-200 rounded-xl overflow-hidden">
              <ImagemComLogin
                src={pending.generated_image_url}
                alt={pending.description}
                className="w-full h-48 object-cover bg-neutral-50"
              />
              <div className="p-3 flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-neutral-800 truncate">{pending.description}</p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    disabled={isResolving}
                    onClick={() => onReject(pending.item_id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50"
                  >
                    <X size={14} /> Descartar
                  </button>
                  <button
                    disabled={isResolving}
                    onClick={() => onApprove(pending.item_id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors disabled:opacity-50"
                  >
                    <Check size={14} /> Aprovar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="p-5 border-t border-neutral-200 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-neutral-600 hover:bg-neutral-100 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={onContinue}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-primary-600 text-white hover:bg-primary-700 transition-colors"
          >
            Exportar PDF
          </button>
        </div>
      </div>
    </div>
  );
};