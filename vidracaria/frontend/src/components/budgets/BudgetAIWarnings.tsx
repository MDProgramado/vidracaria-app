import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { ParseResult } from '../../services/budgetService';

interface BudgetAIWarningsProps {
  parseResult?: ParseResult | null;
  obs?: string | null;
  onEdit: () => void;
}

export const BudgetAIWarnings: React.FC<BudgetAIWarningsProps> = ({ parseResult, obs, onEdit }) => {
  const hasWarnings = (parseResult?.warnings && parseResult.warnings.length > 0) || (obs && obs.includes('Avisos'));

  if (!hasWarnings) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 p-5 rounded-xl flex gap-3 shadow-sm">
      <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={20} />
      <div>
        <h3 className="text-amber-800 font-semibold text-sm">Atenção - O sistema encontrou avisos na geração deste orçamento:</h3>
        {parseResult?.warnings ? (
          <ul className="text-amber-800 text-sm mt-2 space-y-1.5 list-disc list-inside">
            {parseResult.warnings.map((w: string, idx: number) => <li key={idx}>{w}</li>)}
          </ul>
        ) : (
          <pre className="text-amber-800 text-sm mt-2 whitespace-pre-wrap font-sans">
            {obs}
          </pre>
        )}
        <button 
          onClick={onEdit}
          className="text-sm mt-3 text-amber-700 font-medium hover:underline focus:outline-none"
        >
          Clique para editar e corrigir os itens manualmente
        </button>
      </div>
    </div>
  );
};
