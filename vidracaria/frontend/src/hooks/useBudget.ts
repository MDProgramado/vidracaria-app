import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBudgetStore } from '../stores/budgetStore';
import { budgetService } from '../services/budgetService';
import { formatCurrency } from '../utils/formatters';

export function useBudget() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBudget, fetchBudget, parseResult, isLoading, error } = useBudgetStore();

  const [isApproving, setIsApproving] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);

  useEffect(() => {
    if (id) {
      fetchBudget(id);
    }
  }, [id, fetchBudget]);

  const approve = useCallback(async () => {
    if (!id) return;
    try {
      setIsApproving(true);
      await budgetService.approve(id);
      setIsApprovalModalOpen(false);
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

  const generatePdf = useCallback(async () => {
    if (!id) return;
    try {
      setIsGeneratingPdf(true);
      await budgetService.downloadPdf(id);
    } catch (err) {
      alert("Erro ao baixar PDF");
    } finally {
      setIsGeneratingPdf(false);
    }
  }, [id]);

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

  const openApprovalModal = useCallback(() => setIsApprovalModalOpen(true), []);
  const closeApprovalModal = useCallback(() => setIsApprovalModalOpen(false), []);

  return {
    id,
    budget: currentBudget,
    parseResult,
    loading: isLoading,
    error,
    isApproving,
    isGeneratingPdf,
    isApprovalModalOpen,
    openApprovalModal,
    closeApprovalModal,
    approve,
    reject,
    generatePdf,
    sendWhatsApp,
    save
  };
}
