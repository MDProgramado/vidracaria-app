import React from 'react';
import { Client } from '../../services/clientService';
import { Building2, User, Phone, Mail, MapPin, Edit2, Trash2 } from 'lucide-react';
import { formatClientCode } from '../../utils/formatters';

interface ClientInfoCardProps {
  client: Client;
  onEdit: () => void;
  onDelete?: () => void;
}

export const ClientInfoCard: React.FC<ClientInfoCardProps> = ({ client, onEdit, onDelete }) => {
  const isPJ = client.type === 'PJ';
  const hasAddress = Boolean(client.billing_street);

  return (
    <div className="bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-neutral-200 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-100 pb-6">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${isPJ ? 'bg-indigo-50 text-indigo-600' : 'bg-primary-50 text-primary-600'}`}>
            {isPJ ? <Building2 size={24} /> : <User size={24} />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-primary-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-100">
                {formatClientCode((client as any).code, client.id)}
              </span>
              <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">{client.name}</h1>
            </div>
            <p className="text-neutral-500 text-sm mt-0.5">
              {isPJ ? 'Pessoa Jurídica' : 'Pessoa Física'} • Cadastrado em {new Date(client.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 self-start sm:self-auto">
          <button
            onClick={onEdit}
            className="flex items-center gap-2 bg-white border border-neutral-200 text-neutral-700 px-4 py-2 rounded-lg shadow-sm hover:bg-neutral-50 hover:text-neutral-900 transition-colors text-sm font-medium"
          >
            <Edit2 size={16} />
            Editar Cliente
          </button>
          {onDelete && (
            <button
              onClick={onDelete}
              className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-200 px-4 py-2 rounded-lg shadow-sm hover:bg-red-100 transition-colors text-sm font-medium"
              title="Excluir Cliente"
            >
              <Trash2 size={16} />
              Excluir Cliente
            </button>
          )}
        </div>
      </div>

      <div>
        <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">Informações de Contato</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="flex items-start gap-3">
            <Phone className="text-neutral-400 mt-0.5" size={18} />
            <div>
              <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-0.5">Telefone</div>
              <div className="text-sm font-medium text-neutral-900">{client.phone}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="text-neutral-400 mt-0.5" size={18} />
            <div>
              <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-0.5">E-mail</div>
              <div className="text-sm font-medium text-neutral-900">{client.email || 'Não informado'}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Building2 className="text-neutral-400 mt-0.5" size={18} />
            <div>
              <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-0.5">Documento (CPF/CNPJ)</div>
              <div className="text-sm font-medium text-neutral-900">{client.cpf_cnpj || 'Não informado'}</div>
            </div>
          </div>
        </div>

        <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">Endereço de Cobrança</h3>
        <div className="flex items-start gap-3">
          <MapPin className="text-neutral-400 mt-0.5" size={18} />
          <div className="text-sm font-medium text-neutral-900 leading-relaxed">
            {hasAddress ? (
              <>
                {client.billing_street}, {client.billing_number} {client.billing_complement && `(${client.billing_complement})`}
                <br/>
                {client.billing_neighborhood} - {client.billing_city}/{client.billing_state}
                <br/>
                CEP: {client.billing_cep}
              </>
            ) : (
              <span className="text-neutral-400 font-normal">Endereço não cadastrado</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
