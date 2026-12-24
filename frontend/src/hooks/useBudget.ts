import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBudgetStore } from '../stores/budgetStore';
import { budgetService } from '../services/budgetService';
import { imageService } from '../services/imageService';
import { formatCurrency } from '../utils/formatters';

export interface ImagePending {
  item_id: string;
  description: string;
  generated_image_url: string;
}

export function useBudget() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBudget, fetchBudget, parseResult, isLoading, error } = useBudgetStore();

  const [isApproving, setIsApproving] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);

  // Aprovação de imagens geradas (Fonte 2) antes de exportar o PDF.
  const [imagePendings, setImagePendings] = useState<ImagePending[]>([]);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isResolvingImage, setIsResolvingImage] = useState(false);

  // Due date chosen in the approval modal before confirming
  const [approvalDueDate, setApprovalDueDate] = useState('');

  useEffect(() => {
    if (id) {
      fetchBudget(id);
    }
  }, [id, fetchBudget]);

  const refreshBudget = useCallback(async () => {
    if (id) await fetchBudget(id);
  }, [id, fetchBudget]);

  const adjustItem = useCallback(async (itemId: string, unit_price: number) => {
    if (!id) return;
    await budgetService.updateItem(itemId, { unit_price, ai_suggested: false });
    await fetchBudget(id);
  }, [id, fetchBudget]);

  const approve = useCallback(async (dueDate?: string) => {
    if (!id) return;
    try {
      setIsApproving(true);
      await budgetService.approve(id, dueDate);
      setIsApprovalModalOpen(false);
      setApprovalDueDate('');
      await fetchBudget(id);
    } catch (err: any) {
      alert(err?.response?.data?.error || err.message || 'Erro ao aprovar orçamento');
    } finally {
      setIsApproving(false);
    }
  }, [id, fetchBudget]);

  const reject = useCallback(async () => {
    if (!id) return;
    try {
      await budgetService.updateStatus(id, 'RECUSADO');
      await fetchBudget(id);
    } catch (err: any) {
      alert(err?.response?.data?.error || err.message || 'Erro ao recusar orçamento');
    }
  }, [id, fetchBudget]);

  const checkImagePendings = useCallback(async (): Promise<boolean> => {
    if (!id) return false;
    try {
      const pendings = (await imageService.getBudgetPendings(id)) || [];
      setImagePendings(
        pendings.map((p: { id: string; description?: string; generated_image_url?: string | null }) => ({
          item_id: p.id,
          description: p.description || 'Item sem descrição',
          generated_image_url: p.generated_image_url || '',
        }))
      );
      if (pendings.length) {
        setIsImageModalOpen(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [id]);

  const generatePdf = useCallback(async () => {
    if (!id) return;
    const hasPendings = await checkImagePendings();
    if (hasPendings) return;
    try {
      setIsGeneratingPdf(true);
      await budgetService.openPdf(id);
    } catch (err) {
      alert("Erro ao abrir PDF do orçamento");
    } finally {
      setIsGeneratingPdf(false);
    }
  }, [id, checkImagePendings]);

  const resolveImagePending = useCallback(async (itemId: string, decision: 'approve' | 'reject') => {
    if (!id) return;
    try {
      setIsResolvingImage(true);
      if (decision === 'approve') {
        await imageService.approveItemImage(itemId);
      } else {
        await imageService.rejectItemImage(itemId);
      }
      await checkImagePendings();
      await fetchBudget(id);
    } catch (err: any) {
      alert(err?.response?.data?.error || err.message || 'Erro ao avaliar imagem');
    } finally {
      setIsResolvingImage(false);
    }
  }, [id, fetchBudget, checkImagePendings]);

  const closeImageModal = useCallback(() => {
    setIsImageModalOpen(false);
  }, []);

  const generatePdfAfterImages = useCallback(async () => {
    if (!id) return;
    setIsImageModalOpen(false);
    try {
      setIsGeneratingPdf(true);
      await budgetService.openPdf(id);
    } catch (err) {
      alert("Erro ao abrir PDF do orçamento");
    } finally {
      setIsGeneratingPdf(false);
    }
  }, [id]);

  const remove = useCallback(async () => {
    if (!id) return;
    const num = currentBudget?.number ? `#${String(currentBudget.number).padStart(4, '0')}` : `#${id.substring(0, 6)}`;
    if (!window.confirm(`Tem certeza que deseja excluir o Orçamento ${num}? Esta ação não pode ser desfeita.`)) return;

    try {
      await budgetService.delete(id);
      alert(`Orçamento ${num} excluído com sucesso.`);
      navigate('/budgets');
    } catch (err: any) {
      alert(err?.response?.data?.error || err.message || 'Erro ao excluir orçamento');
    }
  }, [id, currentBudget, navigate]);

  const sendWhatsApp = useCallback(() => {
    if (!currentBudget?.client?.phone) {
      alert("Cliente sem telefone cadastrado.");
      return;
    }
    const phone = currentBudget.client.phone.replace(/\D/g, '');
    const text = `Olá ${currentBudget.client.name}, seu orçamento de ${formatCurrency(currentBudget.total)} está pronto!`;
    window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(text)}`, '_blank');
  }, [currentBudget]);

  const save = useCallback(() => {
    if (id) {
      navigate(`/budgets/${id}/edit`);
    }
  }, [id, navigate]);

  const openApprovalModal = useCallback(() => {
    setApprovalDueDate('');
    setIsApprovalModalOpen(true);
  }, []);
  const closeApprovalModal = useCallback(() => {
    setIsApprovalModalOpen(false);
    setApprovalDueDate('');
  }, []);

  return {
    id,
    budget: currentBudget,
    parseResult,
    loading: isLoading,
    error,
    isApproving,
    isGeneratingPdf,
    isApprovalModalOpen,
    approvalDueDate,
    setApprovalDueDate,
    openApprovalModal,
    closeApprovalModal,
    imagePendings,
    isImageModalOpen,
    isResolvingImage,
    resolveImagePending,
    closeImageModal,
    generatePdfAfterImages,
    approve,
    reject,
    remove,
    generatePdf,
    sendWhatsApp,
    save,
    refreshBudget,
    adjustItem
  };
}
