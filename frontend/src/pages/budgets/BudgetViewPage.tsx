import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBudget } from '../../hooks/useBudget';
import { api } from '../../services/api';
import { clientService, Attachment } from '../../services/clientService';
import { BudgetSkeleton } from '../../components/budgets/BudgetSkeleton';
import { BudgetHeaderCard } from '../../components/budgets/BudgetHeaderCard';
import { BudgetItemsTable } from '../../components/budgets/BudgetItemsTable';
import { BudgetActionsBar } from '../../components/budgets/BudgetActionsBar';
import { BudgetApprovalModal } from '../../components/budgets/BudgetApprovalModal';
import { BudgetImageApprovalModal } from '../../components/budgets/BudgetImageApprovalModal';
import { ItemImagesPanel } from '../../components/budgets/ItemImagesPanel';
import { BudgetAIWarnings } from '../../components/budgets/BudgetAIWarnings';
import { BudgetReview } from '../../components/budgets/BudgetReview';
import { ClientAttachmentsList } from '../../components/clients/ClientAttachmentsList';

export const BudgetViewPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    budget,
    parseResult,
    loading,
    error,
    isApproving,
    isGeneratingPdf,
    isApprovalModalOpen,
    approvalDueDate,
    setApprovalDueDate,
    openApprovalModal,
    closeApprovalModal,
    approve,
    reject,
    remove,
    generatePdf,
    sendWhatsApp,
    save,
    adjustItem,
    imagePendings,
    isImageModalOpen,
    isResolvingImage,
    resolveImagePending,
    closeImageModal,
    generatePdfAfterImages,
    refreshBudget
  } = useBudget();

  const [attachments, setAttachments] = useState<Attachment[]>([]);

  useEffect(() => {
    if (budget?.client_id) {
      clientService.getAttachments(budget.client_id)
        .then(data => setAttachments(data || []))
        .catch(() => setAttachments([]));
    }
  }, [budget?.client_id]);

  const handleUploadAttachment = async (file: File) => {
    if (!budget?.client_id) return;
    const uploaded = await clientService.uploadAttachment(budget.client_id, file, 'Orçamento');
    setAttachments(prev => [uploaded, ...prev]);
  };

  const handleRemoveAttachment = async (id: string) => {
    try {
      await clientService.deleteAttachment(id);
      setAttachments(prev => prev.filter(a => a.id !== id));
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || 'Erro ao remover anexo');
    }
  };

  const handleSaveAsExample = async () => {
    if (!budget) return;
    const exampleName = prompt('Digite o nome do Exemplo de Sucesso:', `Exemplo Orçamento #${budget.number || budget.id.substring(0, 6)}`);
    if (!exampleName) return;

    try {
      await api.post('/config/examples', {
        name: exampleName,
        description: `Orçamento completo | ${budget.items?.length || 0} itens`,
        payment_condition: budget.payment_condition || '50/50',
        estimated_price: budget.total || 0
      });
      alert('Exemplo de Sucesso salvo com sucesso na Galeria de Modelos!');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erro ao salvar exemplo.');
    }
  };

  if (loading) return <BudgetSkeleton />;
  if (error) return <div className="p-8 text-center text-red-500 font-medium">Erro: {error}</div>;
  if (!budget) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <BudgetActionsBar
        onBack={() => navigate('/budgets')}
        onSave={save}
        onPdf={generatePdf}
        onWhatsApp={sendWhatsApp}
        onApprove={openApprovalModal}
        onReject={reject}
        onDelete={remove}
        onSaveAsExample={handleSaveAsExample}
        isGeneratingPdf={isGeneratingPdf}
        isApproving={isApproving}
      />

      <BudgetAIWarnings 
        parseResult={parseResult} 
        obs={budget.obs} 
        onEdit={save} 
      />

      {budget.items?.some(item => item.ai_suggested) && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3 shadow-sm">
          <span className="text-lg shrink-0">⚠️</span>
          <div>
            <p className="text-red-800 font-semibold text-sm">
              Este orçamento contém preços sugeridos pela IA. Revise antes de enviar ao cliente.
            </p>
            <p className="text-red-700 text-xs mt-0.5">
              Use o botão "Ajustar" em cada item marcado para confirmar ou corrigir o valor.
            </p>
          </div>
        </div>
      )}

      <BudgetReview
        items={budget.items}
        onAdjust={async (item, unit_price) => {
          if (item.id) await adjustItem(item.id, unit_price);
        }}
      />

      <BudgetHeaderCard budget={budget} />

      <BudgetItemsTable 
        items={budget.items} 
        subtotal={budget.subtotal}
        discount_type={budget.discount_type}
        discount_value={budget.discount_value}
        total={budget.total}
      />

      {/* FOTOS POR ITEM (status + geração assíncrona + aprovação) */}
      <ItemImagesPanel
        items={budget.items}
        loadingStatus={loading}
        onStatusChange={refreshBudget}
      />

      {/* ANEXOS DO PROJETO E FOTOS DA OBRA */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-neutral-200 space-y-4">
        <div className="border-b border-neutral-100 pb-3">
          <h3 className="text-base font-bold text-neutral-900 flex items-center gap-2">
            📁 Fotos, Medições e Anexos do Orçamento
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Anexe fotos da obra, plantas baixas ou documentos técnicos para referência neste orçamento.
          </p>
        </div>
        <ClientAttachmentsList
          attachments={attachments}
          onUpload={handleUploadAttachment}
          onRemove={handleRemoveAttachment}
        />
      </div>

      <BudgetApprovalModal 
        isOpen={isApprovalModalOpen}
        dueDate={approvalDueDate}
        onDueDateChange={setApprovalDueDate}
        onConfirm={() => approve(approvalDueDate || undefined)}
        onCancel={closeApprovalModal}
        isApproving={isApproving}
      />

      {/* Aprovação/descarte de imagens geradas antes da exportação */}
      <BudgetImageApprovalModal
        isOpen={isImageModalOpen}
        pendings={imagePendings}
        isResolving={isResolvingImage}
        onApprove={(itemId) => resolveImagePending(itemId, 'approve')}
        onReject={(itemId) => resolveImagePending(itemId, 'reject')}
        onClose={closeImageModal}
        onContinue={generatePdfAfterImages}
      />
    </div>
  );
};
