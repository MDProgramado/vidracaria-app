import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useClientDetail, ClientTab } from '../../hooks/useClientDetail';
import { clientService } from '../../services/clientService';
import { ClientSkeleton } from '../../components/clients/ClientSkeleton';
import { ClientInfoCard } from '../../components/clients/ClientInfoCard';
import { ClientWorksitesList } from '../../components/clients/ClientWorksitesList';
import { ClientContactsList } from '../../components/clients/ClientContactsList';
import { ClientBudgetsTable } from '../../components/clients/ClientBudgetsTable';
import { ClientAttachmentsList } from '../../components/clients/ClientAttachmentsList';
import { ClientEditModal } from '../../components/clients/ClientEditModal';
import { ChevronLeft } from 'lucide-react';

interface ClientTabContentProps {
  activeTab: ClientTab;
  isPJ: boolean;
  worksites: any[];
  contacts: any[];
  attachments: any[];
  budgets: any[];
  loading: boolean;
  addWorksite: (data: any) => void;
  removeWorksite: (id: string) => void;
  addContact: (data: any) => void;
  removeContact: (id: string) => void;
  uploadAttachment: (file: File) => void;
  removeAttachment: (id: string) => void;
}

function ClientTabContent({
  activeTab,
  isPJ,
  worksites,
  contacts,
  attachments,
  budgets,
  loading,
  addWorksite,
  removeWorksite,
  addContact,
  removeContact,
  uploadAttachment,
  removeAttachment
}: ClientTabContentProps) {
  if (activeTab === 'obras' && isPJ) {
    return (
      <ClientWorksitesList
        worksites={worksites}
        onAdd={() => addWorksite({ nickname: 'Nova Obra' })}
        onRemove={removeWorksite}
      />
    );
  }
  if (activeTab === 'contatos') {
    return (
      <ClientContactsList
        contacts={contacts}
        onAdd={() => addContact({ name: 'Novo Contato', role: 'Engenheiro' })}
        onRemove={removeContact}
      />
    );
  }
  if (activeTab === 'anexos') {
    return (
      <ClientAttachmentsList
        attachments={attachments}
        onUpload={uploadAttachment}
        onRemove={removeAttachment}
      />
    );
  }
  if (activeTab === 'historico') {
    return <ClientBudgetsTable budgets={budgets} loading={loading} />;
  }
  if (activeTab === 'financeiro') {
    const totalOrcado = budgets.reduce((acc, b) => acc + Number(b.total || 0), 0);
    const aprovados = budgets.filter(b => b.status === 'APROVADO_OS_GERADA');
    const totalAprovado = aprovados.reduce((acc, b) => acc + Number(b.total || 0), 0);
    const pendentes = budgets.filter(b => ['EM_ELABORACAO', 'ENVIADO_AGUARDANDO_APROVACAO', 'AGUARDANDO_MEDICAO', 'MEDICAO_REALIZADA'].includes(b.status));
    const totalPendente = pendentes.reduce((acc, b) => acc + Number(b.total || 0), 0);
    const recusados = budgets.filter(b => b.status === 'RECUSADO');
    const totalRecusado = recusados.reduce((acc, b) => acc + Number(b.total || 0), 0);
    const taxaConversao = budgets.length > 0 ? ((aprovados.length / budgets.length) * 100).toFixed(1) : '0.0';

    const formatBRL = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

    return (
      <div className="p-6 sm:p-8">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-neutral-50 rounded-lg p-4 border border-neutral-100">
            <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Total Orçado</span>
            <p className="text-lg font-bold text-neutral-900 mt-1">{formatBRL(totalOrcado)}</p>
            <p className="text-xs text-neutral-400 mt-0.5">{budgets.length} orçamento{budgets.length !== 1 ? 's' : ''}</p>
          </div>
          <div className="bg-emerald-50 rounded-lg p-4 border border-emerald-100">
            <span className="text-xs font-medium text-emerald-600 uppercase tracking-wider">Aprovado</span>
            <p className="text-lg font-bold text-emerald-700 mt-1">{formatBRL(totalAprovado)}</p>
            <p className="text-xs text-emerald-500 mt-0.5">{aprovados.length} aprovado{aprovados.length !== 1 ? 's' : ''}</p>
          </div>
          <div className="bg-amber-50 rounded-lg p-4 border border-amber-100">
            <span className="text-xs font-medium text-amber-600 uppercase tracking-wider">Pendente</span>
            <p className="text-lg font-bold text-amber-700 mt-1">{formatBRL(totalPendente)}</p>
            <p className="text-xs text-amber-500 mt-0.5">{pendentes.length} pendente{pendentes.length !== 1 ? 's' : ''}</p>
          </div>
          <div className="bg-red-50 rounded-lg p-4 border border-red-100">
            <span className="text-xs font-medium text-red-600 uppercase tracking-wider">Recusado</span>
            <p className="text-lg font-bold text-red-700 mt-1">{formatBRL(totalRecusado)}</p>
            <p className="text-xs text-red-500 mt-0.5">{recusados.length} recusado{recusados.length !== 1 ? 's' : ''}</p>
          </div>
        </div>

        <div className="bg-primary-50 rounded-lg p-4 border border-primary-100 flex items-center justify-between">
          <div>
            <span className="text-sm font-medium text-primary-700">Taxa de Conversão</span>
            <p className="text-xs text-primary-500 mt-0.5">Orçamentos aprovados / total</p>
          </div>
          <span className="text-2xl font-bold text-primary-700">{taxaConversao}%</span>
        </div>
      </div>
    );
  }
  return (
    <div className="p-6 sm:p-8 text-neutral-600 text-sm">
      Selecione uma das abas acima para visualizar Obras, Contatos, Anexos ou Histórico de Orçamentos deste cliente.
    </div>
  );
}

export const ClientDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    client,
    budgets,
    worksites,
    contacts,
    attachments,
    loading,
    error,
    activeTab,
    setActiveTab,
    updateClient,
    addWorksite,
    removeWorksite,
    addContact,
    removeContact,
    uploadAttachment,
    removeAttachment
  } = useClientDetail();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  if (loading) return <ClientSkeleton />;
  if (error) return <div className="p-8 text-center text-red-500 font-medium">{error}</div>;
  if (!client) return null;

  const handleDeleteClient = async () => {
    if (!client) return;
    if (confirm("Tem certeza que deseja excluir este cliente? Esta ação pode ser revertida por um administrador.")) {
      try {
        await clientService.deleteClient(client.id);
        alert("Cliente excluído com sucesso");
        navigate("/clients");
      } catch (err: any) {
        if (err.response?.status === 409) {
          alert("Cliente possui ordens de serviço pendentes.");
        } else {
          alert(err.response?.data?.error || err.message || "Erro ao excluir cliente.");
        }
      }
    }
  };

  const isPJ = client.type === 'PJ';
  const tabs: { id: ClientTab; label: string; show?: boolean }[] = [
    { id: 'dados', label: 'Dados Cadastrais' },
    { id: 'obras', label: 'Obras', show: isPJ },
    { id: 'contatos', label: 'Contatos' },
    { id: 'anexos', label: 'Anexos' },
    { id: 'historico', label: 'Histórico' },
    { id: 'financeiro', label: 'Financeiro' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/clients" className="p-2.5 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 text-neutral-600 transition-colors shadow-sm">
          <ChevronLeft size={20} />
        </Link>
        <span className="text-sm font-medium text-neutral-500">Voltar para Clientes</span>
      </div>

      <ClientInfoCard
        client={client}
        onEdit={() => setIsEditModalOpen(true)}
        onDelete={handleDeleteClient}
      />

      <div className="relative overflow-hidden">
        <div className="flex overflow-x-auto border-b border-neutral-200 hide-scrollbar pt-2">
          {tabs.filter(t => t.show !== false).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap px-4 sm:px-6 py-3 border-b-2 font-medium text-sm transition-colors min-h-[44px] ${
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-600 font-bold'
                  : 'border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-6 bg-gradient-to-l from-neutral-50 to-transparent pointer-events-none md:hidden" />
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 min-h-[400px]">
        <ClientTabContent
          activeTab={activeTab}
          isPJ={isPJ}
          worksites={worksites}
          contacts={contacts}
          attachments={attachments}
          budgets={budgets}
          loading={loading}
          addWorksite={addWorksite}
          removeWorksite={removeWorksite}
          addContact={addContact}
          removeContact={removeContact}
          uploadAttachment={uploadAttachment}
          removeAttachment={removeAttachment}
        />
      </div>

      <ClientEditModal
        isOpen={isEditModalOpen}
        client={client}
        onSave={async (data) => {
          await updateClient(data);
          setIsEditModalOpen(false);
        }}
        onCancel={() => setIsEditModalOpen(false)}
      />
    </div>
  );
};

