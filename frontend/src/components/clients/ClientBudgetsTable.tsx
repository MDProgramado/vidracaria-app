import React from 'react';
import { Link } from 'react-router-dom';
import { Budget } from '../../services/budgetService';
import { formatCurrency, formatDate, formatBudgetNumber, translateBudgetStatus } from '../../utils/formatters';
import { FileText } from 'lucide-react';

interface ClientBudgetsTableProps {
  budgets: Budget[];
  loading?: boolean;
}

export const ClientBudgetsTable: React.FC<ClientBudgetsTableProps> = ({ budgets, loading = false }) => {
  if (loading) {
    return <div className="p-8 text-center text-neutral-500">Carregando orçamentos...</div>;
  }

  if (budgets.length === 0) {
    return (
      <div className="p-6 sm:p-8">
        <div className="text-center py-12 text-neutral-400 bg-neutral-50/50 rounded-xl border border-dashed border-neutral-200">
          <FileText size={32} className="mx-auto mb-3 text-neutral-300" />
          <p className="font-medium text-neutral-600">Nenhum orçamento encontrado para este cliente.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8">
      <h3 className="text-base font-semibold text-neutral-900 mb-4 sm:mb-6">Orçamentos Vinculados</h3>
      
      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-300 text-neutral-500">
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider">Número</th>
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider">Data</th>
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider text-right">Valor</th>
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {budgets.map((b) => (
              <tr key={b.id} className="hover:bg-neutral-50 transition-colors">
                <td className="py-4 px-2 font-medium text-primary-600 text-sm">
                  <Link to={`/budgets/${b.id}`} className="hover:underline">
                    {formatBudgetNumber(b.number, b.id)}
                  </Link>
                </td>
                <td className="py-4 px-2 text-neutral-600 text-sm">{formatDate(b.created_at)}</td>
                <td className="py-4 px-2 text-right font-medium text-neutral-900 text-sm">{formatCurrency(b.total)}</td>
                <td className="py-4 px-2 text-center">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-50 text-primary-700">
                    {translateBudgetStatus(b.status)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards View */}
      <div className="block md:hidden space-y-3">
        {budgets.map((b) => (
          <div key={b.id} className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
            <div className="flex justify-between items-center">
              <Link to={`/budgets/${b.id}`} className="font-bold text-primary-700 text-base">
                {formatBudgetNumber(b.number, b.id)}
              </Link>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-100 text-primary-800">
                {translateBudgetStatus(b.status)}
              </span>
            </div>
            <div className="flex justify-between items-center text-sm pt-1 border-t border-neutral-200/60">
              <span className="text-neutral-500">{formatDate(b.created_at)}</span>
              <span className="font-bold text-neutral-900 text-base">{formatCurrency(b.total)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
