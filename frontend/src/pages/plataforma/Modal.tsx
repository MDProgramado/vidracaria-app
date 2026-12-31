import { ReactNode, useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
  /** Falso numa tela que não pode sumir por engano (a da senha temporária). */
  fecharComEsc?: boolean;
}

/** Janela simples do painel: fecha no "Fechar" e no Esc. */
export function Modal({ titulo, aoFechar, children, fecharComEsc = true }: ModalProps) {
  useEffect(() => {
    if (!fecharComEsc) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aoFechar, fecharComEsc]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4">
      <div role="dialog" aria-modal="true" aria-label={titulo} className="w-full max-w-md bg-white rounded-xl border border-neutral-200 p-6 shadow-lg">
        <div className="flex items-start justify-between mb-5">
          <h2 className="text-lg font-bold text-neutral-900">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="p-1 rounded-md text-neutral-500 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
