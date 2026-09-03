import React, { useEffect, useState } from 'react';
import { useClientStore } from '../../stores/clientStore';
import { ClientQuickForm } from '../../components/forms/ClientQuickForm';
import { Search, Plus, User, Building2, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatClientCode } from '../../utils/formatters';

export const ClientListPage: React.FC = () => {
  const { clients, total, page, limit, totalPages, isLoading, fetchClients } = useClientStore();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'' | 'PF' | 'PJ'>('');
  const [status, setStatus] = useState<'active' | 'deleted' | 'all'>('active');
  const [isQuickFormOpen, setIsQuickFormOpen] = useState(false);

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchClients({ search, type, status, page: 1, limit });
    }, 500);
    return () => clearTimeout(handler);
  }, [search, type, status, limit, fetchClients]);

  useEffect(() => {
    fetchClients({ search, type, status, page, limit });
  }, [page, status]);

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= totalPages) {
      fetchClients({ search, type, status, page: newPage, limit });
    }
  };

  const handleClientCreated = (_clientId: string) => {
    fetchClients({ search, type, status, page: 1, limit });
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Clientes</h1>
          <p className="text-neutral-500 text-sm mt-1">Gerencie clientes, construtoras e arquitetos.</p>
        </div>
        <button 
          onClick={() => setIsQuickFormOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors shadow-sm text-sm"
        >
          <Plus size={18} />
          <span>Novo Cliente</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl shadow-sm border border-neutral-200">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
          <input 
            type="text" 
            placeholder="Buscar por código (CLI-0001), nome, telefone ou CNPJ..." 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-neutral-300 rounded-lg text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all"
          />
        </div>
        <div className="flex bg-neutral-100 rounded-lg p-1 min-h-[44px] items-center">
          <button 
            onClick={() => setType('')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${type === '' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-700'}`}
          >
            Todos
          </button>
          <button 
            onClick={() => setType('PF')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${type === 'PF' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-700'}`}
          >
            Físico
          </button>
          <button 
            onClick={() => setType('PJ')}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-all ${type === 'PJ' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-700'}`}
          >
            Jurídico
          </button>
        </div>
        <div className="flex bg-neutral-100 rounded-lg p-1 min-h-[44px] items-center">
          <button 
            onClick={() => setStatus('active')}
            className={`px-3 py-2 text-sm font-semibold rounded-md transition-all ${status === 'active' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-700'}`}
          >
            Ativos
          </button>
          <button 
            onClick={() => setStatus('deleted')}
            className={`px-3 py-2 text-sm font-semibold rounded-md transition-all ${status === 'deleted' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-700'}`}
          >
            Excluídos
          </button>
          <button 
            onClick={() => setStatus('all')}
            className={`px-3 py-2 text-sm font-semibold rounded-md transition-all ${status === 'all' ? 'bg-white text-neutral-900 shadow-sm border border-neutral-200' : 'text-neutral-500 hover:text-neutral-700'}`}
          >
            Todos
          </button>
        </div>
      </div>

      {/* Client List */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        {isLoading && clients.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-neutral-400">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500 mb-4"></div>
            <p>Carregando clientes...</p>
          </div>
        ) : clients.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-neutral-400">
            <User size={48} className="mb-4 text-neutral-300" />
            <p className="text-base font-medium text-neutral-600">Nenhum cliente encontrado</p>
            <p className="text-sm">Tente ajustar seus filtros de busca.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-neutral-50/50 border-b border-neutral-200">
                    <th className="px-6 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider">Código</th>
                    <th className="px-6 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider">Cliente</th>
                    <th className="px-6 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider">Contato</th>
                    <th className="px-6 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider">Documento</th>
                    <th className="px-6 py-3 text-xs font-medium text-neutral-500 uppercase tracking-wider text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {clients.map(client => (
                    <tr key={client.id} className="hover:bg-neutral-50 transition-colors group">
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-bold bg-primary-50 text-primary-700 border border-primary-100">
                          {formatClientCode((client as any).code, client.id)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${client.type === 'PJ' ? 'bg-indigo-50 text-indigo-600 border border-indigo-100' : 'bg-primary-50 text-primary-600 border border-primary-100'}`}>
                            {client.type === 'PJ' ? <Building2 size={16} /> : <User size={16} />}
                          </div>
                          <div>
                            <div className="font-medium text-neutral-900">{client.name}</div>
                            <div className="text-xs text-neutral-500">{client.type === 'PJ' ? 'Pessoa Jurídica' : 'Pessoa Física'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-neutral-700">{client.phone}</div>
                        <div className="text-xs text-neutral-500">{client.email || '--'}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-neutral-100 text-neutral-600 border border-neutral-200">
                          {client.cpf_cnpj || '--'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link 
                          to={`/clients/${client.id}`}
                          className="inline-flex items-center justify-center p-2 text-primary-600 hover:bg-primary-50 rounded-md transition-colors min-h-[44px] min-w-[44px]"
                          title="Ver Detalhes"
                        >
                          <Eye size={18} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="block md:hidden divide-y divide-neutral-100">
              {clients.map(client => (
                <div key={client.id} className="p-4 space-y-3 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-bold bg-primary-50 text-primary-700 border border-primary-100">
                      {formatClientCode((client as any).code, client.id)}
                    </span>
                    <span className="text-xs font-medium text-neutral-500 px-2 py-0.5 bg-neutral-100 rounded-md">
                      {client.type === 'PJ' ? 'Pessoa Jurídica' : 'Pessoa Física'}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className={`p-2.5 rounded-lg shrink-0 ${client.type === 'PJ' ? 'bg-indigo-50 text-indigo-600' : 'bg-primary-50 text-primary-600'}`}>
                      {client.type === 'PJ' ? <Building2 size={20} /> : <User size={20} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-neutral-900 text-base leading-snug">{client.name}</p>
                      <p className="text-sm font-medium text-neutral-700 mt-0.5">{client.phone}</p>
                      {client.email && <p className="text-xs text-neutral-500 truncate">{client.email}</p>}
                      {client.cpf_cnpj && (
                        <p className="text-xs text-neutral-500 mt-1 font-mono">{client.cpf_cnpj}</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex justify-end">
                    <Link
                      to={`/clients/${client.id}`}
                      className="px-4 py-2.5 bg-primary-50 text-primary-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 hover:bg-primary-100 transition-colors min-h-[44px]"
                    >
                      <Eye size={14} /> Ver Ficha do Cliente
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination */}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-neutral-200 bg-neutral-50/50">
            <span className="text-sm text-neutral-500">
              Mostrando <span className="font-medium text-neutral-900">{Math.min((page - 1) * limit + 1, total)}</span> a <span className="font-medium text-neutral-900">{Math.min(page * limit, total)}</span> de <span className="font-medium text-neutral-900">{total}</span> resultados
            </span>
            <div className="flex gap-1">
              <button 
                onClick={() => handlePageChange(page - 1)}
                disabled={page === 1}
                className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-neutral-200 disabled:opacity-50 text-neutral-600 transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <button 
                onClick={() => handlePageChange(page + 1)}
                disabled={page === totalPages}
                className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-neutral-200 disabled:opacity-50 text-neutral-600 transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <ClientQuickForm 
        isOpen={isQuickFormOpen} 
        onClose={() => setIsQuickFormOpen(false)} 
        onSuccess={handleClientCreated}
      />
    </div>
  );
};
