import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImageIcon, Camera, RefreshCw, AlertTriangle, CheckCircle2, Clock, X } from 'lucide-react';
import { BudgetItem } from '../../services/budgetService';
import { imageService, ImageGenStatus } from '../../services/imageService';

interface ItemImagesPanelProps {
  items?: BudgetItem[];
  loadingStatus: boolean;
  onStatusChange: () => void;
}

const STATUS_META: Record<ImageGenStatus, { label: string; className: string }> = {
  sem_geracao: { label: 'Sem foto', className: 'bg-neutral-100 text-neutral-500' },
  gerando: { label: 'Gerando…', className: 'bg-amber-50 text-amber-700' },
  pendente_aprovacao: { label: 'Aguardando aprovação', className: 'bg-blue-50 text-blue-700' },
  aprovado: { label: 'Aprovada', className: 'bg-emerald-50 text-emerald-700' },
  descartado: { label: 'Descartada', className: 'bg-neutral-100 text-neutral-500' },
  erro_geracao: { label: 'Falha ao gerar', className: 'bg-red-50 text-red-700' },
};

/** Toast discreto — complementa o badge, não substitui. */
function ReadyToast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      role="status"
      className="fixed bottom-6 right-6 z-[70] flex items-center gap-3 bg-white border border-neutral-200 rounded-xl shadow-lg px-4 py-3 max-w-sm"
    >
      <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
      <p className="text-sm font-medium text-neutral-800 leading-snug">{message}</p>
      <button
        onClick={onClose}
        className="ml-1 text-neutral-400 hover:text-neutral-700 p-1 rounded-md shrink-0"
        aria-label="Dispensar aviso"
      >
        <X size={15} />
      </button>
    </div>
  );
}

export const ItemImagesPanel: React.FC<ItemImagesPanelProps> = ({ items, loadingStatus, onStatusChange }) => {
  const [statuses, setStatuses] = useState<Record<string, ImageGenStatus>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const prevStatuses = useRef<Record<string, ImageGenStatus>>({});
  const [toast, setToast] = useState<string | null>(null);

  // Referências para manter refreshStatuses estável (evita loops de refetch
  // quando onStatusChange refaz o fetch do orçamento).
  const itemsRef = useRef<BudgetItem[]>(items || []);
  const onStatusChangeRef = useRef(onStatusChange);
  useEffect(() => {
    itemsRef.current = items || [];
  }, [items]);
  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);
  const itemsKey = (items || []).filter((i) => i.id).map((i) => i.id).join('|');

  const refreshStatuses = useCallback(async () => {
    const validItems = itemsRef.current.filter((i) => i.id);
    if (!validItems.length) return;
    const entries = await Promise.all(
      validItems.map(async (item) => {
        try {
          const s = await imageService.getItemImageStatus(item.id!);
          return [item.id!, s.image_gen_status];
        } catch {
          return [item.id!, item.image_gen_status || 'sem_geracao'];
        }
      })
    );
    const map = Object.fromEntries(entries) as Record<string, ImageGenStatus>;

    // Transição gerando → pendente_aprovacao: aviso discreto para quem está na tela.
    const prev = prevStatuses.current;
    let flippedToPending = false;
    let changed = false;
    for (const [itemId, next] of Object.entries(map)) {
      if (prev[itemId] !== next) {
        changed = true;
        if (prev[itemId] === 'gerando' && next === 'pendente_aprovacao') flippedToPending = true;
      }
    }
    prevStatuses.current = map;

    setStatuses(map);
    if (flippedToPending) setToast('Imagem pronta para aprovação — revise antes de exportar o PDF');
    // Só refaz o fetch completo do orçamento quando um status REALMENTE mudou.
    // A cada tick do polling com status idêntico, nada é refetched — evita o
    // "pisca" da página inteira (fetchBudget alterna isLoading/skeleton).
    if (changed) onStatusChangeRef.current();
  }, []);

  // Semeia o mapa anterior com o status que o orçamento já traz, para que o
  // primeiro refresh da montagem não conte como "mudança" e dispare um refetch.
  useEffect(() => {
    if (Object.keys(prevStatuses.current).length > 0) return;
    const initial: Record<string, ImageGenStatus> = {};
    for (const item of itemsRef.current) {
      if (item.id) initial[item.id] = item.image_gen_status || 'sem_geracao';
    }
    prevStatuses.current = initial;
  }, [itemsKey]);

  // Sincroniza status sempre que o CONJUNTO de itens mudar (não a identidade
  // do array — refetch do orçamento não deve disparar um novo refresh).
  useEffect(() => {
    refreshStatuses();
  }, [itemsKey, refreshStatuses]);

  // Polling leve (5s) apenas enquanto houver item "gerando"; para sozinho
  // assim que todos saírem desse estado (pendente_aprovacao / erro_geracao / etc).
  const isAnyGenerating = Object.values(statuses).some((s) => s === 'gerando');
  useEffect(() => {
    if (!isAnyGenerating) return;
    const interval = setInterval(refreshStatuses, 5000);
    return () => clearInterval(interval);
  }, [isAnyGenerating, itemsKey, refreshStatuses]);

  const handleUpload = async (itemId: string, file: File) => {
    setUploadingId(itemId);
    try {
      await imageService.uploadItemBasePhoto(itemId, file);
      prevStatuses.current = { ...prevStatuses.current, [itemId]: 'gerando' };
      await refreshStatuses();
    } catch (err) {
      const e = err as { message?: string; response?: { data?: { error?: string } } };
      alert(e?.response?.data?.error || e?.message || 'Erro ao enviar foto');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-neutral-200 space-y-4">
      {toast && <ReadyToast message={toast} onClose={() => setToast(null)} />}

      <div className="border-b border-neutral-100 pb-3">
        <h3 className="text-base font-bold text-neutral-900 flex items-center gap-2">
          <ImageIcon size={18} className="text-primary-600" />
          Fotos dos Itens
        </h3>
        <p className="text-xs text-neutral-500 mt-0.5">
          Anexe uma foto real do ambiente de cada item para gerar a simulação que irá no PDF. Sem foto,
          o orçamento usa uma foto de referência do catálogo (projeto similar já entregue) ou nenhuma imagem.
        </p>
      </div>

      {loadingStatus ? (
        <div className="flex items-center justify-center py-6 text-neutral-400 text-sm">Carregando…</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(items || []).map((item) => {
            const status = statuses[item.id!] || item.image_gen_status || 'sem_geracao';
            const meta = STATUS_META[status];
            const isGenerating = status === 'gerando';
            const pending = status === 'pendente_aprovacao';
            return (
              <div key={item.id} className="flex flex-col p-3 border border-neutral-200 rounded-xl gap-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-neutral-800 leading-snug">{item.description}</p>
                  <span className={`shrink-0 text-[10px] font-semibold px-2 py-1 rounded-full ${meta.className}`}>
                    {meta.label}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <label className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isGenerating ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed' : 'bg-primary-50 text-primary-700 hover:bg-primary-100'
                  }`}>
                    <Camera size={14} />
                    {uploadingId === item.id ? 'Enviando…' : 'Foto do ambiente'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={isGenerating || uploadingId !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file && item.id) handleUpload(item.id, file);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {isGenerating && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-amber-600">
                      <RefreshCw size={13} className="animate-spin" /> gerando
                    </span>
                  )}
                  {status === 'erro_geracao' && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-red-600">
                      <AlertTriangle size={13} /> Falha — envie outra foto
                    </span>
                  )}
                  {pending && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-blue-600">
                      <Clock size={13} /> Aprove antes de exportar
                    </span>
                  )}
                  {status === 'aprovado' && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600">
                      <CheckCircle2 size={13} /> Será usada no PDF
                    </span>
                  )}
                  {status === 'descartado' && (
                    <span className="text-xs text-neutral-400">Pode gerar novamente</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};