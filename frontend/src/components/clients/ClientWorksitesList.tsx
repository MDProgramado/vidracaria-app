import React from 'react';
import { ClientWorksite } from '../../services/clientService';
import { Building2, Plus, Trash2 } from 'lucide-react';

interface ClientWorksitesListProps {
  worksites: ClientWorksite[];
  onAdd: () => void;
  onRemove?: (id: string) => void;
}

export const ClientWorksitesList: React.FC<ClientWorksitesListProps> = ({ worksites, onAdd, onRemove }) => {
  const isEmpty = worksites.length === 0;

  return (
    <div className="p-6 sm:p-8">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-base font-semibold text-neutral-900">Obras Vinculadas</h3>
        <button
          onClick={onAdd}
          className="flex items-center gap-2 text-sm px-4 py-2 bg-neutral-100 text-neutral-700 hover:bg-neutral-200 rounded-lg font-medium transition-colors"
        >
          <Plus size={16} /> Nova Obra
        </button>
      </div>

      {isEmpty ? (
        <div className="text-center py-12 text-neutral-400 bg-neutral-50/50 rounded-xl border border-dashed border-neutral-200">
          <Building2 size={32} className="mx-auto mb-3 text-neutral-300" />
          <p className="font-medium text-neutral-600">Nenhuma obra cadastrada para este cliente.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {worksites.map(w => (
            <div key={w.id} className="p-5 border border-neutral-200 rounded-xl hover:shadow-sm transition-shadow relative group">
              <div className="flex justify-between items-start">
                <div className="font-semibold text-neutral-900">{w.nickname}</div>
                {onRemove && (
                  <button
                    onClick={() => onRemove(w.id)}
                    className="text-neutral-400 hover:text-red-600 transition-colors p-1 opacity-0 group-hover:opacity-100"
                    title="Remover obra"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <div className="text-sm text-neutral-600 mt-1">{w.street}, {w.number} - {w.city}</div>
              {w.contact_name && (
                <div className="mt-4 pt-3 border-t border-neutral-100 text-sm text-neutral-500">
                  Contato local: <span className="font-medium text-neutral-900">{w.contact_name}</span> ({w.contact_phone})
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
