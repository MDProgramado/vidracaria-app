import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useBudget } from '../../hooks/useBudget';
import { BudgetSkeleton } from '../../components/budgets/BudgetSkeleton';
import { BudgetHeaderCard } from '../../components/budgets/BudgetHeaderCard';
import { BudgetItemsTable } from '../../components/budgets/BudgetItemsTable';
import { BudgetActionsBar } from '../../components/budgets/BudgetActionsBar';
import { BudgetApprovalModal } from '../../components/budgets/BudgetApprovalModal';
import { BudgetAIWarnings } from '../../components/budgets/BudgetAIWarnings';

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
    openApprovalModal,
    closeApprovalModal,
    approve,
    reject,
    generatePdf,
    sendWhatsApp,
    save
  } = useBudget();

  if (loading) return <BudgetSkeleton />;
  if (error) return <div className="p-8 text-center text-red-500 font-medium">Erro: {error}</div>;
  if (!budget) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <BudgetActionsBar
        onBack={() => navigate('/clients')}
        onSave={save}
        onPdf={generatePdf}
        onWhatsApp={sendWhatsApp}
        onApprove={openApprovalModal}
        onReject={reject}
        isGeneratingPdf={isGeneratingPdf}
        isApproving={isApproving}
      />

      <BudgetAIWarnings 
        parseResult={parseResult} 
        obs={budget.obs} 
        onEdit={save} 
      />

      <BudgetHeaderCard budget={budget} />

      <BudgetItemsTable 
        items={budget.items} 
        subtotal={budget.subtotal}
        discount_type={budget.discount_type}
        discount_value={budget.discount_value}
        total={budget.total}
      />

      <BudgetApprovalModal 
        isOpen={isApprovalModalOpen}
        onConfirm={approve}
        onCancel={closeApprovalModal}
        isApproving={isApproving}
      />
    </div>
  );
};
