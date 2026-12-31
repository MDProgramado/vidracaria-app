import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { api } from '../../services/api';
import { clientService, Client } from '../../services/clientService';

interface Props {
  pedido: { id: string; contact_name?: string | null; contact_phone?: string | null; contact_email?: string | null };
  onFechar: () => void;
  onLigado: () => void;
}

/**
 * Liga um pedido de LGPD que chegou pelo link público a um cliente da
 * empresa (etapa 4). Usa a mesma busca da lista de clientes.
 */
export function LigarClienteModal({ pedido, onFechar, onLigado }: Props) {
  const [busca, setBusca] = useState(pedido.contact_phone || pedido.contact_name || '');
  const [clientes, setClientes] = useState<Client[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [ligando, setLigando] = useState<string | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    const termo = busca.trim();
    if (termo.length < 2) {
      setClientes([]);
      return;
    }
    let ativo = true;
    const espera = setTimeout(() => {
      setBuscando(true);
      clientService
        .getClients({ search: termo, limit: 10 })
        .then((res) => {
          if (ativo) setClientes(res.data);
        })
        .catch(() => {
          if (ativo) setErro('Não foi possível buscar os clientes.');
        })
        .finally(() => {
          if (ativo) setBuscando(false);
        });
    }, 300);
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [busca]);

  async function ligar(clientId: string) {
    setErro('');
    try {
      setLigando(clientId);
      await api.post(`/gdpr/requests/${pedido.id}/vincular`, { client_id: clientId });
      onLigado();
    } catch (err: any) {
      setErro(err?.response?.data?.error || 'Não foi possível ligar o pedido ao cliente.');
    } finally {
      setLigando(null);
    }
  }

  return (
    <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ligar-cliente-titulo"
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] overflow-y-auto flex flex-col"
      >
        <div className="flex justify-between items-center p-6 border-b border-neutral-100">
          <h3 id="ligar-cliente-titulo" className="text-lg font-bold text-neutral-900">Ligar a um cliente</h3>
          <button
            onClick={onFechar}
            aria-label="Fechar"
            className="text-neutral-400 hover:text-neutral-600 p-2 rounded-lg hover:bg-neutral-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-xs text-neutral-600">
            Pedido de <strong>{pedido.contact_name}</strong>
            {pedido.contact_phone ? `, telefone ${pedido.contact_phone}` : ''}
            {pedido.contact_email ? `, e-mail ${pedido.contact_email}` : ''}. Confirme quem é a pessoa antes de ligar.
          </p>
          <label className="block">
            <span className="block text-sm font-medium text-neutral-700 mb-1">Buscar cliente</span>
            <span className="relative block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Nome, telefone ou CPF/CNPJ"
                className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 pl-9 focus:ring-primary-500 focus:border-primary-500"
              />
            </span>
          </label>
          {erro && <p className="text-sm text-red-700" role="alert">{erro}</p>}
          <ul className="divide-y divide-neutral-100 border border-neutral-100 rounded-lg">
            {buscando && <li className="p-3 text-xs text-neutral-500">Buscando...</li>}
            {!buscando && busca.trim().length >= 2 && clientes.length === 0 && (
              <li className="p-3 text-xs text-neutral-500">Nenhum cliente encontrado.</li>
            )}
            {clientes.map((c) => (
              <li key={c.id} className="p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-neutral-900 truncate">{c.name}</p>
                  <p className="text-xs text-neutral-500">{c.phone}</p>
                </div>
                <button
                  onClick={() => ligar(c.id)}
                  disabled={ligando !== null}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-lg text-xs font-medium hover:bg-primary-700 disabled:opacity-50 min-h-[38px]"
                >
                  {ligando === c.id ? 'Ligando...' : 'Ligar'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
