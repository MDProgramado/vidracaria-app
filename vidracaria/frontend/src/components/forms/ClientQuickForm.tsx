import React, { useState } from 'react';
import { useClientStore } from '../../stores/clientStore';
import { X, AlertTriangle } from 'lucide-react';
import { formatPhone } from '../../utils/formatters';

interface ClientQuickFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (clientId: string) => void;
}

export const ClientQuickForm: React.FC<ClientQuickFormProps> = ({ isOpen, onClose, onSuccess }) => {
  const { createClient, clients, isLoading, error } = useClientStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [isPJ, setIsPJ] = useState(false);
  const [cpfCnpj, setCpfCnpj] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [phoneWarning, setPhoneWarning] = useState<string | null>(null);

  if (!isOpen) return null;

  const cleanPhone = (val: string) => val.replace(/\D/g, '');

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value);
    setPhone(formatted);
    const digits = cleanPhone(formatted);
    if (digits.length >= 10) {
      const duplicate = clients.find(c => cleanPhone(c.phone) === digits);
      if (duplicate) {
        setPhoneWarning(`Já existe cliente "${duplicate.name}" com este telefone. Deseja editar?`);
      } else {
        setPhoneWarning(null);
      }
    } else {
      setPhoneWarning(null);
    }
  };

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
      setName('');
      setPhone('');
      setIsPJ(false);
      setCpfCnpj('');
      setPrivacyAccepted(false);
      setPhoneWarning(null);
    } catch (err) {
      // Error is handled in the store and displayed below
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white w-full max-w-md max-h-[85vh] rounded-t-2xl sm:rounded-xl shadow-xl overflow-hidden flex flex-col my-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b shrink-0">
          <h2 className="text-lg font-semibold text-slate-800">Novo Cliente Rápido</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 min-h-[44px] min-w-[44px] flex items-center justify-center">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1">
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
                className="w-full border border-slate-300 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                placeholder="Ex: João da Silva"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Telefone (WhatsApp) *</label>
              <input 
                type="text" 
                required
                value={phone}
                onChange={handlePhoneChange}
                className="w-full border border-slate-300 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
                placeholder="Ex: (11) 99999-9999"
              />
              {phoneWarning && (
                <div className="mt-2 flex items-start gap-2 p-2 bg-amber-50 text-amber-700 text-xs rounded-md border border-amber-200">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>{phoneWarning}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input 
                type="checkbox" 
                id="isPJ" 
                checked={isPJ}
                onChange={(e) => setIsPJ(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-5 h-5"
              />
              <label htmlFor="isPJ" className="text-sm text-slate-700 font-medium cursor-pointer">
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
                  className="w-full border border-slate-300 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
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
                className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-5 h-5"
              />
              <label htmlFor="privacyAccepted" className="text-sm text-slate-700 cursor-pointer">
                Li e aceito a                 <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">Política de Privacidade</a> *
              </label>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-slate-50 flex justify-end gap-2 shrink-0">
          <button 
            type="button" 
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[44px]"
          >
            Cancelar
          </button>
          <button 
            type="submit" 
            form="quick-client-form"
            disabled={isLoading || !name || !phone || (isPJ && !cpfCnpj) || !privacyAccepted}
            className="px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
          >
            {isLoading ? 'Salvando...' : 'Salvar Cliente'}
          </button>
        </div>
      </div>
    </div>
  );
};
