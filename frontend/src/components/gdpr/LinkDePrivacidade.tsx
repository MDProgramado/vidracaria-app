import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';

/**
 * O link público para os clientes da vidraçaria pedirem a exclusão dos dados
 * (LGPD). O pedido entra só nesta empresa (etapa 4).
 */
export function LinkDePrivacidade() {
  const companyId = useAuthStore((s) => s.user?.companyId);
  const [copiado, setCopiado] = useState(false);
  if (!companyId) return null;

  const link = `${window.location.origin}/privacidade/${companyId}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-6 sm:p-8 space-y-3">
      <div className="flex items-center gap-2.5 text-neutral-900 font-bold text-lg">
        <ShieldCheck className="text-primary-600" size={24} />
        <h2>Link para pedidos de privacidade</h2>
      </div>
      <p className="text-sm text-neutral-600">
        Mande este link para o cliente que pedir para apagar os dados dele. O pedido aparece no Painel LGPD.
      </p>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          readOnly
          value={link}
          aria-label="Link para pedidos de privacidade"
          onFocus={(e) => e.target.select()}
          className="flex-1 bg-neutral-50 border border-neutral-300 text-neutral-800 text-sm rounded-lg p-2.5"
        />
        <button
          type="button"
          onClick={copiar}
          className="px-4 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 min-h-[44px]"
        >
          {copiado ? 'Copiado' : 'Copiar'}
        </button>
      </div>
    </div>
  );
}
