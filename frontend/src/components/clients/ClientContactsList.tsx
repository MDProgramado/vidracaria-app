import React from 'react';
import { Contact } from '../../services/clientService';
import { User, Plus, Trash2 } from 'lucide-react';

interface ClientContactsListProps {
  contacts: Contact[];
  onAdd: () => void;
  onRemove?: (id: string) => void;
}

export const ClientContactsList: React.FC<ClientContactsListProps> = ({ contacts, onAdd, onRemove }) => {
  const isEmpty = contacts.length === 0;

  return (
    <div className="p-6 sm:p-8">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-base font-semibold text-neutral-900">Contatos Influenciadores</h3>
        <button
          onClick={onAdd}
          className="flex items-center gap-2 text-sm px-4 py-2 bg-neutral-100 text-neutral-700 hover:bg-neutral-200 rounded-lg font-medium transition-colors"
        >
          <Plus size={16} /> Novo Contato
        </button>
      </div>

      {isEmpty ? (
        <div className="text-center py-12 text-neutral-400 bg-neutral-50/50 rounded-xl border border-dashed border-neutral-200">
          <User size={32} className="mx-auto mb-3 text-neutral-300" />
          <p className="font-medium text-neutral-600">Nenhum contato cadastrado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contacts.map(c => (
            <div key={c.id} className="p-5 border border-neutral-200 rounded-xl hover:shadow-sm transition-shadow relative group">
              <div className="flex justify-between items-start">
                <div className="font-semibold text-neutral-900">{c.name}</div>
                {onRemove && (
                  <button
                    onClick={() => onRemove(c.id)}
                    className="text-neutral-400 hover:text-red-600 transition-colors p-1 opacity-0 group-hover:opacity-100"
                    title="Remover contato"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
              <div className="text-xs text-primary-600 font-medium mt-0.5">{c.role || 'Sem função'}</div>
              <div className="mt-3 space-y-1">
                {c.phone && <div className="text-sm text-neutral-600">{c.phone}</div>}
                {c.email && <div className="text-sm text-neutral-600">{c.email}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
