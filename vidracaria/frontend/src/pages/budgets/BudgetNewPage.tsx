import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useBudgetStore } from '../../stores/budgetStore';
import { useClientStore } from '../../stores/clientStore';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { budgetService, Budget } from '../../services/budgetService';
import { api } from '../../services/api';
import { formatCurrency, formatDate, translateBudgetStatus } from '../../utils/formatters';
import { Sparkles, AlertCircle, Info, Mic, MicOff, ChevronRight, Clock, FileText } from 'lucide-react';

import { ErrorModal } from '../../components/shared/ErrorModal';

export const BudgetNewPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const exampleId = searchParams.get('example');
  const templateId = searchParams.get('templateId');

  const { clients, fetchClients } = useClientStore();
  const { generateBudget, isLoading, error } = useBudgetStore();
  
  const [clientId, setClientId] = useState('');
  const [text, setText] = useState('');
  const [recentBudgets, setRecentBudgets] = useState<Budget[]>([]);
  const [loadingBudgets, setLoadingBudgets] = useState(false);
  const [modalErrorMessage, setModalErrorMessage] = useState<string | null>(null);

  const baseTextRef = React.useRef('');

  const {
    isListening,
    transcript,
    error: speechError,
    isSupported: isSpeechSupported,
    startListening,
    stopListening
  } = useSpeechRecognition();

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [capturedText, setCapturedText] = useState(false);

  useEffect(() => {
    fetchClients();

    // Check if coming from Success Example or Template
    if (exampleId) {
      api.get(`/config/examples/${exampleId}`)
        .then(res => {
          const ex = res.data;
          if (ex) {
            if (ex.template_id) setSelectedTemplateId(ex.template_id);
            const width = ex.default_width || 200;
            const height = ex.default_height || 200;
            const glass = ex.glass_name || 'Temperado 8mm';
            const templateOrName = ex.template_name || ex.name;
            setText(`${templateOrName} ${width}x${height} ${glass} com instalação completa`);
          }
        })
        .catch(() => {});
    } else if (templateId) {
      setSelectedTemplateId(templateId);
      api.get('/config/templates')
        .then(res => {
          const templates = res.data || [];
          const tpl = templates.find((t: any) => t.id === templateId);
          if (tpl) {
            const glass = tpl.default_glass_name || 'Temperado';
            setText(`${tpl.name} 200x200 ${glass} com instalação no local`);
          }
        })
        .catch(() => {});
    }
  }, [fetchClients, exampleId, templateId]);

  // Fetch recent budgets when client changes
  useEffect(() => {
    if (!clientId) {
      setRecentBudgets([]);
      return;
    }
    setLoadingBudgets(true);
    budgetService.getByClient(clientId, 5)
      .then(res => setRecentBudgets(Array.isArray(res) ? res : (res as any)?.data || []))
      .catch(() => setRecentBudgets([]))
      .finally(() => setLoadingBudgets(false));
  }, [clientId]);

  // Update text field as speech recognition streams transcript
  useEffect(() => {
    if (isListening && transcript) {
      const base = baseTextRef.current;
      const separator = base.length > 0 && !base.endsWith(' ') ? ' ' : '';
      setText(base + separator + transcript);
    }
  }, [transcript, isListening]);

  const handleToggleSpeech = () => {
    if (!isSpeechSupported) {
      setModalErrorMessage("Seu navegador não possui suporte ao recurso de reconhecimento de voz. Recomendamos utilizar o Google Chrome ou Microsoft Edge.");
      return;
    }
    if (isListening) {
      stopListening();
      if (text.length > baseTextRef.current.length) {
        setCapturedText(true);
      }
    } else if (capturedText) {
      setCapturedText(false);
    } else {
      setCapturedText(false);
      baseTextRef.current = text;
      startListening();
    }
  };

  const handleGenerate = async () => {
    if (!clientId) {
      setModalErrorMessage("Por favor, selecione um cliente antes de gerar o orçamento.");
      return;
    }
    if (text.length < 5) {
      setModalErrorMessage("Descreva o pedido com mais detalhes (mínimo 5 caracteres) para que a IA possa interpretar o orçamento.");
      return;
    }

    const newId = await generateBudget(clientId, text, selectedTemplateId, exampleId);
    if (newId) {
      navigate(`/budgets/${newId}`);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'APROVADO_OS_GERADA': return 'bg-emerald-100 text-emerald-700';
      case 'RECUSADO': return 'bg-red-100 text-red-700';
      case 'EM_ELABORACAO': return 'bg-blue-100 text-blue-700';
      case 'ENVIADO_AGUARDANDO_APROVACAO': return 'bg-amber-100 text-amber-700';
      default: return 'bg-neutral-100 text-neutral-600';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Novo Orçamento Inteligente</h1>
        <p className="text-neutral-500 text-sm mt-1">Descreva o que o cliente deseja e a inteligência artificial calculará tudo.</p>
      </div>
      
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg flex items-start gap-3 shadow-sm">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{error}</span>
        </div>
      )}

      {speechError && (
        <div className="bg-amber-50 border border-amber-200 text-amber-700 px-4 py-3 rounded-lg flex items-start gap-3 shadow-sm">
          <AlertCircle size={20} className="shrink-0 mt-0.5" />
          <span className="text-sm font-medium">{speechError}</span>
        </div>
      )}

      {/* Main Form Area */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 sm:p-8">
        <div className="mb-8">
          <label className="block text-sm font-medium text-neutral-700 mb-2">1. Selecione o Cliente</label>
          <select 
            value={clientId} 
            onChange={(e) => setClientId(e.target.value)}
            className="w-full bg-white border border-neutral-300 text-neutral-900 text-base rounded-xl focus:ring-primary-500 focus:border-primary-500 block p-3 shadow-sm transition-colors min-h-[44px] h-11"
          >
            <option value="">-- Clique para selecionar --</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>{c.name} {c.type === 'PJ' && c.cpf_cnpj ? `(${c.cpf_cnpj})` : ''} - {c.phone}</option>
            ))}
          </select>
        </div>

        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-neutral-700">2. Descreva o Pedido</label>
            <button 
              type="button"
              onClick={handleToggleSpeech}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 shadow-sm border min-h-[44px] active:scale-95 ${
                isListening 
                  ? 'bg-red-100 text-red-700 border-red-300 hover:bg-red-200 animate-pulse' 
                  : capturedText
                    ? 'bg-green-50 text-green-700 border-green-300 hover:bg-green-100'
                    : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
              }`}
              title={isListening ? 'Clique para parar de gravar' : capturedText ? 'Texto capturado. Clique para gravar novamente' : 'Clique para gravar áudio'}
              style={!isListening && !capturedText ? { backgroundColor: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' } : {}}
            >
              {isListening ? (
                <>
                  <MicOff size={16} />
                  <span>🔴 Gravando...</span>
                </>
              ) : capturedText ? (
                <>
                  <span>✅ Texto capturado</span>
                </>
              ) : (
                <>
                  <Mic size={16} />
                  <span>🎤 Gravar</span>
                </>
              )}
            </button>
          </div>
          
          <div className="relative">
            <textarea 
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ex: Box 4 folhas 200x200 temperado 8mm incolor com instalação no centro..."
              className={`w-full bg-neutral-50 border text-neutral-900 rounded-xl focus:ring-primary-500 focus:border-primary-500 block p-4 shadow-sm min-h-[160px] text-base resize-y transition-colors ${
                isListening ? 'border-red-300 ring-2 ring-red-200' : 'border-neutral-300'
              }`}
            />
            {isListening && (
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-red-500 text-xs font-medium">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                </span>
                Gravando... fale agora
              </div>
            )}
          </div>
          
          <div className="flex items-start gap-2 mt-3 text-neutral-500">
            <Info size={16} className="shrink-0 mt-0.5 text-neutral-400" />
            <p className="text-xs">
              Dica: Mencione o <span className="font-medium text-neutral-700">produto</span>, <span className="font-medium text-neutral-700">medidas</span> (largura x altura), <span className="font-medium text-neutral-700">tipo do vidro/cor</span>, <span className="font-medium text-neutral-700">espessura</span> e se necessita de <span className="font-medium text-neutral-700">instalação</span>.
            </p>
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isLoading || !clientId || text.length < 5}
          className="w-full flex justify-center items-center gap-2 py-3.5 px-4 border border-transparent rounded-xl shadow-sm text-base font-bold text-white bg-primary-600 hover:bg-primary-700 active:scale-98 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 min-h-[44px]"
        >
          {isLoading ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-t-2 border-white"></div>
              <span>Analisando pedido...</span>
            </>
          ) : (
            <>
              <Sparkles size={20} />
              <span>Gerar Orçamento Mágico</span>
            </>
          )}
        </button>
      </div>

      {/* Helper Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-neutral-50 rounded-xl border border-neutral-200 p-5 hover:border-neutral-300 transition-colors">
          <h3 className="text-sm font-semibold text-neutral-900 mb-3 flex items-center gap-2">
            <Sparkles className="text-warning" size={16} /> Exemplos de Sucesso
          </h3>
          <ul className="text-sm text-neutral-600 space-y-2.5">
            <li className="flex gap-2"><ChevronRight size={16} className="text-neutral-400 shrink-0" /> <span>"Janela de correr 2,50 x 2,40 comum 6mm incolor"</span></li>
            <li className="flex gap-2"><ChevronRight size={16} className="text-neutral-400 shrink-0" /> <span>"Porta de vidro correr 2.10x2.10 temperado 10mm verde"</span></li>
            <li className="flex gap-2"><ChevronRight size={16} className="text-neutral-400 shrink-0" /> <span>"Box de canto 120x120 vidro fumê 8mm com kit preto"</span></li>
          </ul>
        </div>
        
        <div className="bg-neutral-50 rounded-xl border border-neutral-200 p-5 hover:border-neutral-300 transition-colors">
          <h3 className="text-sm font-semibold text-neutral-900 mb-3 flex items-center gap-2">
            <Clock size={16} className="text-primary-500" /> Últimos Orçamentos
          </h3>
          
          {!clientId ? (
            <div className="h-full min-h-[100px] flex items-center justify-center text-sm text-neutral-400">
              Selecione um cliente para ver o histórico.
            </div>
          ) : loadingBudgets ? (
            <div className="h-full min-h-[100px] flex items-center justify-center">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-t-2 border-primary-400"></div>
            </div>
          ) : recentBudgets.length === 0 ? (
            <div className="h-full min-h-[100px] flex items-center justify-center text-sm text-neutral-400">
              Nenhum orçamento encontrado para este cliente.
            </div>
          ) : (
            <ul className="space-y-2">
              {(Array.isArray(recentBudgets) ? recentBudgets : []).map(b => (
                <li key={b.id}>
                  <button
                    onClick={() => navigate(`/budgets/${b.id}`)}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-lg hover:bg-white border border-transparent hover:border-neutral-200 transition-all text-left group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText size={14} className="text-neutral-400 shrink-0 group-hover:text-primary-500 transition-colors" />
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-neutral-800 block truncate">
                          {formatDate(b.created_at)}
                        </span>
                        <span className={`inline-block text-xs px-1.5 py-0.5 rounded-full mt-0.5 ${getStatusColor(b.status)}`}>
                          {translateBudgetStatus(b.status)}
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-neutral-700 whitespace-nowrap">
                      {formatCurrency(b.total)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <ErrorModal
        isOpen={Boolean(modalErrorMessage)}
        title="Atenção ao Gerar Orçamento"
        message={modalErrorMessage || ''}
        onClose={() => setModalErrorMessage(null)}
      />
      
    </div>
  );
};
