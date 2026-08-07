import React, { useState } from 'react';
import { useClientStore } from '../../stores/clientStore';
import { X } from 'lucide-react';
import { formatPhone } from '../../utils/formatters';

interface ClientQuickFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (clientId: string) => void;
}

export const ClientQuickForm: React.FC<ClientQuickFormProps> = ({ isOpen, onClose, onSuccess }) => {
  const { createClient, isLoading, error } = useClientStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isPJ, setIsPJ] = useState(false);
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const client = await createClient({
        name,
        phone,
        type: isPJ ? 'PJ' : 'PF',
        cpf_cnpj: cpfCnpj || undefined,
        privacy_accepted: privacyAccepted,
      });
      if (onSuccess) onSuccess(client.id);
      onClose();
      // Reset form
      setName('');
      setPhone('');
      setIsPJ(false);
      setCpfCnpj('');
      setPrivacyAccepted(false);
    } catch (err) {
      // Error is handled in the store and displayed below
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="bg-white w-full max-w-md rounded-xl shadow-xl overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold text-slate-800">Novo Cliente Rápido</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-slate-100 text-slate-500">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-md border border-red-200">
              {typeof error === 'string' ? error : JSON.stringify(error)}
            </div>
          )}

          <form id="quick-client-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nome Completo / Razão Social *</label>
              <input 
                type="text" 
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: João da Silva"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Telefone (WhatsApp) *</label>
              <input 
                type="text" 
                required
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ex: 11999999999"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input 
                type="checkbox" 
                id="isPJ" 
                checked={isPJ}
                onChange={(e) => setIsPJ(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="isPJ" className="text-sm text-slate-700 font-medium">
                Pessoa Jurídica (Empresa)
              </label>
            </div>

            {isPJ && (
              <div className="pt-2 animate-in fade-in slide-in-from-top-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">CNPJ *</label>
                <input 
                  type="text" 
                  required={isPJ}
                  value={cpfCnpj}
                  onChange={(e) => setCpfCnpj(e.target.value)}
                  className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ex: 00.000.000/0001-00"
                />
              </div>
            )}

            <div className="flex items-start gap-2 pt-2 mt-2">
              <input 
                type="checkbox" 
                id="privacyAccepted" 
                required
                checked={privacyAccepted}
                onChange={(e) => setPrivacyAccepted(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="privacyAccepted" className="text-sm text-slate-700">
                Li e aceito a <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Política de Privacidade</a> *
              </label>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-slate-50 flex justify-end gap-2">
          <button 
            type="button" 
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Cancelar
          </button>
          <button 
            type="submit" 
            form="quick-client-form"
            disabled={isLoading || !name || !phone || (isPJ && !cpfCnpj) || !privacyAccepted}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Salvando...' : 'Salvar Cliente'}
          </button>
        </div>
      </div>
    </div>
  );
};
