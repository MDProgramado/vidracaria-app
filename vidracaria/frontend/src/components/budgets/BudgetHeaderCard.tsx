import React from 'react';
import { Budget } from '../../services/budgetService';
import { formatDate, formatBudgetNumber, translateBudgetStatus } from '../../utils/formatters';

interface BudgetHeaderCardProps {
  budget: Budget;
}

export const BudgetHeaderCard: React.FC<BudgetHeaderCardProps> = ({ budget }) => {
  const budgetNum = formatBudgetNumber(budget.number, budget.id);
  const statusLabel = translateBudgetStatus(budget.status);

  return (
    <div className="bg-white p-6 md:p-8 rounded-xl shadow-sm border border-neutral-200 space-y-6">
      <div className="border-b-2 border-neutral-900 pb-6 flex flex-col md:flex-row justify-between gap-6">
        <div>
          <h2 className="text-3xl font-bold uppercase tracking-tight text-neutral-900">Orçamento</h2>
          <div className="flex items-center gap-3 mt-2">
            <p className="text-neutral-500 font-medium">Nº {budgetNum}</p>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-50 text-primary-700 border border-primary-100">
              {statusLabel}
            </span>
          </div>
        </div>
        <div className="text-left md:text-right">
          <p className="font-bold text-neutral-900 tracking-tight">Vidraçaria System</p>
          <p className="text-sm text-neutral-500 mt-1">Data: {formatDate(budget.created_at)}</p>
          <p className="text-sm text-neutral-500">Validade: {budget.validity_days || 7} dias</p>
        </div>
      </div>

      <div className="p-5 bg-neutral-50 rounded-xl border border-neutral-100">
        <h3 className="font-semibold text-neutral-900 uppercase text-xs tracking-wider mb-3">Dados do Cliente</h3>
        <p className="text-neutral-900 text-lg font-medium">{budget.client?.name || 'Cliente Não Informado'}</p>
        <div className="flex items-center gap-4 mt-1 text-sm text-neutral-600">
          {budget.client?.phone && <p>{budget.client.phone}</p>}
          {budget.client?.cpf_cnpj && (
            <>
              <span className="text-neutral-300">•</span>
              <p>{budget.client.cpf_cnpj}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
