import React from 'react';
import { BudgetItem } from '../../services/budgetService';

interface BudgetItemsTableProps {
  items?: BudgetItem[];
  subtotal: number;
  discount_type?: 'PERCENT' | 'FIXED' | null;
  discount_value?: number | null;
  total: number;
}

export const formatBRL = (val: number): string => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
};

export const BudgetItemsTable: React.FC<BudgetItemsTableProps> = ({
  items = [],
  subtotal,
  discount_type,
  discount_value,
  total
}) => {
  const hasDiscount = Number(discount_value || 0) > 0;
  const discountLabel = discount_type === 'PERCENT'
    ? `${discount_value}%`
    : formatBRL(discount_value || 0);

  return (
    <div className="bg-white p-6 md:p-8 rounded-xl shadow-sm border border-neutral-200">
      {/* Mobile: cards */}
      <div className="block sm:hidden space-y-3">
        {items.map((item, index) => (
          <div key={item.id || index} className="bg-neutral-50 rounded-xl border border-neutral-200 p-4 space-y-2">
            <div className="flex justify-between items-start gap-2">
              <p className="font-bold text-neutral-900 text-sm">{item.description}</p>
              <span className="font-bold text-neutral-900 text-sm whitespace-nowrap">{formatBRL(item.total_price)}</span>
            </div>
            <div className="flex justify-between items-center text-xs text-neutral-500 pt-2 border-t border-neutral-200/60">
              <span>Qtd: <strong className="text-neutral-700">{item.quantity} {item.unit}</strong></span>
              <span>Unit: <strong className="text-neutral-700">{formatBRL(item.unit_price)}</strong></span>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <p className="text-xs text-neutral-400 italic text-center py-4">Nenhum item cadastrado.</p>
        )}
      </div>

      {/* Desktop: tabela */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-300 text-neutral-500">
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider">Descrição</th>
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider text-center">Qtd</th>
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider text-right">V. Unit</th>
              <th className="py-3 px-2 font-semibold uppercase text-xs tracking-wider text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {items.map((item, index) => (
              <tr key={index} className="hover:bg-neutral-50 transition-colors odd:bg-neutral-50/50">
                <td className="py-4 px-2 text-neutral-800 text-sm max-w-[300px] whitespace-pre-wrap">{item.description}</td>
                <td className="py-4 px-2 text-center text-neutral-600 text-sm whitespace-nowrap">{item.quantity} {item.unit}</td>
                <td className="py-4 px-2 text-right text-neutral-600 text-sm whitespace-nowrap">{formatBRL(item.unit_price)}</td>
                <td className="py-4 px-2 text-right text-neutral-900 font-medium text-sm whitespace-nowrap">{formatBRL(item.total_price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end mt-8 border-t border-neutral-200 pt-6">
        <div className="w-64 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-neutral-500 text-sm">Subtotal:</span>
            <span className="font-medium text-neutral-700">{formatBRL(subtotal)}</span>
          </div>
          
          {hasDiscount && (
            <div className="flex justify-between items-center">
              <span className="text-neutral-500 text-sm">Desconto:</span>
              <span className="font-medium text-red-600">- {discountLabel}</span>
            </div>
          )}
          
          <div className="flex justify-between items-end pt-4 border-t border-neutral-200">
            <span className="text-neutral-900 font-semibold tracking-tight">TOTAL</span>
            <span className="text-2xl font-bold text-primary-600 tracking-tight">{formatBRL(total)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
