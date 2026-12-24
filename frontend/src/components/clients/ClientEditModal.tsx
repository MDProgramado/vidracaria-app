import React, { useState, useEffect } from 'react';
import { Client } from '../../services/clientService';
import { X, Save } from 'lucide-react';

interface ClientEditModalProps {
  isOpen: boolean;
  client: Client;
  onSave: (data: Partial<Client>) => void;
  onCancel: () => void;
}

interface FormInputProps {
  label: string;
  value?: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
}

function FormInput({ label, value = '', onChange, type = 'text', required = false }: FormInputProps) {
  return (
    <div>
      <label className="block text-xs font-semibold text-neutral-600 uppercase mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        required={required}
        className="w-full px-3 py-2.5 border border-neutral-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:outline-none min-h-[44px]"
      />
    </div>
  );
}

const CLIENT_FIELDS: (keyof Client)[] = [
  'name', 'phone', 'email', 'cpf_cnpj',
  'billing_street', 'billing_number', 'billing_complement',
  'billing_neighborhood', 'billing_city', 'billing_state', 'billing_cep'
];

function initFormData(client?: Client): Record<string, string> {
  if (!client) return {};
  const res: Record<string, string> = {};
  for (const key of CLIENT_FIELDS) {
    const val = client[key];
    res[key] = typeof val === 'string' ? val : '';
  }
  return res;
}

export const ClientEditModal: React.FC<ClientEditModalProps> = ({ isOpen, client, onSave, onCancel }) => {
  const [formData, setFormData] = useState<Record<string, string>>({});

  useEffect(() => {
    setFormData(initFormData(client));
  }, [client]);

  if (!isOpen) return null;

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData as Partial<Client>);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-neutral-900/50 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-4 sm:p-6 border border-neutral-200 space-y-5 relative my-auto">
        <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
          <h3 className="text-lg font-semibold text-neutral-900">Editar Dados do Cliente</h3>
          <button onClick={onCancel} className="text-neutral-400 hover:text-neutral-600 p-2 rounded-lg hover:bg-neutral-100 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormInput label="Nome" value={formData.name} onChange={v => handleChange('name', v)} required />
            <FormInput label="Telefone" value={formData.phone} onChange={v => handleChange('phone', v)} required />
            <FormInput label="E-mail" value={formData.email} onChange={v => handleChange('email', v)} type="email" />
            <FormInput label="CPF / CNPJ" value={formData.cpf_cnpj} onChange={v => handleChange('cpf_cnpj', v)} />
          </div>

          <h4 className="font-semibold text-sm text-neutral-800 pt-2 border-t border-neutral-100">Endereço de Cobrança</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <FormInput label="Rua / Logradouro" value={formData.billing_street} onChange={v => handleChange('billing_street', v)} />
            </div>
            <FormInput label="Número" value={formData.billing_number} onChange={v => handleChange('billing_number', v)} />
            <FormInput label="Bairro" value={formData.billing_neighborhood} onChange={v => handleChange('billing_neighborhood', v)} />
            <FormInput label="Cidade" value={formData.billing_city} onChange={v => handleChange('billing_city', v)} />
            <FormInput label="CEP" value={formData.billing_cep} onChange={v => handleChange('billing_cep', v)} />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-neutral-100">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 min-h-[44px]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 min-h-[44px]"
            >
              <Save size={16} /> Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
