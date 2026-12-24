import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { configService } from '../../services/configService';
import { useConfigStore } from '../../stores/configStore';
import { formatCurrency } from '../../utils/formatters';
import { 
  Package, Plus, Search, Edit3, FileText, Zap, Star, Trash2, 
  X, Check, Info, LayoutTemplate, Settings, AlertTriangle
} from 'lucide-react';

interface TemplateItem {
  id?: string;
  item_type: 'VIDRO' | 'ACESSORIO' | 'MAO_DE_OBRA';
  product_id: string;
  product_name?: string;
  quantity_type: string;
  quantity_value: number;
}

interface ProductTemplate {
  id: string;
  name: string;
  category: string;
  default_glass_id?: string | null;
  default_glass_name?: string | null;
  is_active: boolean;
  items?: TemplateItem[];
}

interface BudgetExample {
  id: string;
  name: string;
  description?: string;
  template_id?: string;
  template_name?: string;
  template_category?: string;
  default_width?: number;
  default_height?: number;
  default_glass_id?: string;
  glass_name?: string;
  payment_condition?: string;
  estimated_price?: number;
}

interface FrequentBudget {
  template_id: string;
  name: string;
  category: string;
  use_count: number;
  avg_price: number;
  default_glass_id?: string;
  glass_name?: string;
}

export const TemplateCenterPage: React.FC = () => {
  const navigate = useNavigate();
  const { glassPrices, accessories, laborPrices, fetchGlassPrices, fetchAccessories, fetchLaborPrices } = useConfigStore();

  const [templates, setTemplates] = useState<ProductTemplate[]>([]);
  const [examples, setExamples] = useState<BudgetExample[]>([]);
  const [frequentBudgets, setFrequentBudgets] = useState<FrequentBudget[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Quick Edit Modal State
  const [editingTemplate, setEditingTemplate] = useState<ProductTemplate | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Example Modal State
  const [isExampleModalOpen, setIsExampleModalOpen] = useState(false);
  const [newExampleData, setNewExampleData] = useState({
    name: '',
    description: '',
    template_id: '',
    default_width: 200,
    default_height: 200,
    default_glass_id: '',
    payment_condition: '50/50',
    estimated_price: 0
  });

  // Example Detail Modal State
  const [selectedExampleDetails, setSelectedExampleDetails] = useState<BudgetExample | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        fetchGlassPrices(),
        fetchAccessories(),
        fetchLaborPrices()
      ]);

      const [tplRes, exRes, freqRes] = await Promise.all([
        api.get('/config/templates'),
        api.get('/config/examples'),
        api.get('/dashboard/frequent-budgets')
      ]);

      setTemplates(tplRes.data || []);
      setExamples(exRes.data || []);
      setFrequentBudgets(freqRes.data || []);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Erro ao carregar Central de Modelos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Category Icon & Color Mapping
  const getCategoryTheme = (category: string) => {
    const cat = (category || '').toUpperCase();
    if (cat.includes('BOX')) {
      return { icon: '🚿', bg: 'bg-cyan-50 border-cyan-200 text-cyan-700', badge: 'bg-cyan-100 text-cyan-800' };
    }
    if (cat.includes('JANELA')) {
      return { icon: '🪟', bg: 'bg-blue-50 border-blue-200 text-blue-700', badge: 'bg-blue-100 text-blue-800' };
    }
    if (cat.includes('PORTA')) {
      return { icon: '🚪', bg: 'bg-amber-50 border-amber-200 text-amber-700', badge: 'bg-amber-100 text-amber-800' };
    }
    if (cat.includes('ESPELHO')) {
      return { icon: '🪞', bg: 'bg-purple-50 border-purple-200 text-purple-700', badge: 'bg-purple-100 text-purple-800' };
    }
    if (cat.includes('SACADA') || cat.includes('ENVIDRAÇAMENTO')) {
      return { icon: '🏠', bg: 'bg-emerald-50 border-emerald-200 text-emerald-700', badge: 'bg-emerald-100 text-emerald-800' };
    }
    if (cat.includes('GUARDA') || cat.includes('CORPO')) {
      return { icon: '🛡️', bg: 'bg-indigo-50 border-indigo-200 text-indigo-700', badge: 'bg-indigo-100 text-indigo-800' };
    }
    return { icon: '📦', bg: 'bg-neutral-50 border-neutral-200 text-neutral-700', badge: 'bg-neutral-100 text-neutral-800' };
  };

  // Filtered Templates & Examples
  const filteredTemplates = useMemo(() => {
    if (!search.trim()) return templates;
    const term = search.toLowerCase();
    return templates.filter(t => 
      t.name.toLowerCase().includes(term) || 
      t.category.toLowerCase().includes(term)
    );
  }, [templates, search]);

  const filteredExamples = useMemo(() => {
    if (!search.trim()) return examples;
    const term = search.toLowerCase();
    return examples.filter(e => 
      e.name.toLowerCase().includes(term) || 
      (e.description && e.description.toLowerCase().includes(term))
    );
  }, [examples, search]);

  // Quick Edit Modal Handlers
  const handleOpenEditModal = (template?: ProductTemplate) => {
    if (template) {
      setEditingTemplate(JSON.parse(JSON.stringify(template)));
    } else {
      setEditingTemplate({
        id: '',
        name: '',
        category: 'BOX',
        default_glass_id: glassPrices[0]?.id || '',
        is_active: true,
        items: []
      });
    }
    setIsModalOpen(true);
  };

  const handleSaveTemplate = async () => {
    if (!editingTemplate || !editingTemplate.name.trim()) {
      alert('Por favor, informe o nome do modelo.');
      return;
    }

    try {
      const payload = {
        name: editingTemplate.name,
        category: editingTemplate.category,
        default_glass_id: editingTemplate.default_glass_id || null,
        is_active: true,
        items: (editingTemplate.items || []).map((item, idx) => ({
          item_type: item.item_type,
          product_id: item.product_id,
          quantity_type: item.quantity_type || 'FIXO',
          quantity_value: Number(item.quantity_value || 1),
          sort_order: idx + 1
        }))
      };

      if (editingTemplate.id) {
        await api.put(`/config/templates/${editingTemplate.id}`, payload);
      } else {
        await api.post('/config/templates', payload);
      }

      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || 'Erro ao salvar modelo.');
    }
  };

  const handleToggleItem = (index: number) => {
    if (!editingTemplate) return;
    const newItems = [...(editingTemplate.items || [])];
    newItems.splice(index, 1);
    setEditingTemplate({ ...editingTemplate, items: newItems });
  };

  const handleAddItemToRecipe = (type: 'ACESSORIO' | 'MAO_DE_OBRA' | 'VIDRO', productId: string, productName: string) => {
    if (!editingTemplate || !productId) return;
    const existing = editingTemplate.items || [];
    const newItem: TemplateItem = {
      item_type: type,
      product_id: productId,
      product_name: productName,
      quantity_type: 'FIXO',
      quantity_value: 1
    };
    setEditingTemplate({ ...editingTemplate, items: [...existing, newItem] });
  };

  // Create Example Handlers
  const handleSaveExample = async () => {
    if (!newExampleData.name.trim()) {
      alert('Informe o nome do exemplo.');
      return;
    }

    try {
      await api.post('/config/examples', newExampleData);
      setIsExampleModalOpen(false);
      setNewExampleData({
        name: '',
        description: '',
        template_id: '',
        default_width: 200,
        default_height: 200,
        default_glass_id: '',
        payment_condition: '50/50',
        estimated_price: 0
      });
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || err.message || 'Erro ao criar exemplo.');
    }
  };

  const handleDeleteExample = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Deseja realmente remover este Exemplo de Sucesso?')) return;
    try {
      await api.delete(`/config/examples/${id}`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erro ao excluir exemplo.');
    }
  };

  const handleDeleteTemplate = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('Tem certeza que deseja excluir este modelo? Esta ação não pode ser desfeita.')) return;
    try {
      await configService.deleteTemplate(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
      alert('Modelo excluído com sucesso!');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Erro ao excluir modelo');
    }
  };

  if (loading) {
    return (
      <div className="h-full w-full flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-t-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      
      {/* HEADER TOP BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-neutral-200">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2.5">
            <Package className="text-primary-600" size={26} />
            Central de Modelos de Orçamento
          </h1>
          <p className="text-neutral-500 text-sm mt-1">
            Galeria de receitas pré-configuradas e exemplos de sucesso para gerar orçamentos instantâneos em 1 clique.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
            <input
              type="text"
              placeholder="Buscar modelo ou exemplo..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 text-sm rounded-xl text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm w-64"
            />
          </div>

          <button
            onClick={() => setIsExampleModalOpen(true)}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm transition-colors"
          >
            <Zap size={16} />
            + Novo Exemplo
          </button>

          <button
            onClick={() => handleOpenEditModal()}
            className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm transition-colors"
          >
            <Plus size={16} />
            + Novo Modelo
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl font-medium text-sm flex items-center gap-2">
          <AlertTriangle size={18} /> {error}
        </div>
      )}

      {/* SEÇÃO ⭐ MAIS USADOS (SUGESTÕES AUTOMÁTICAS) */}
      {frequentBudgets.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-400/5 to-transparent p-6 rounded-2xl border border-amber-200 space-y-4">
          <div className="flex items-center gap-2">
            <Star className="text-amber-500 fill-amber-500" size={20} />
            <h2 className="text-base font-bold text-neutral-900">
              ⭐ Mais Usados nos Últimos 90 Dias (Sugestões Automáticas)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {frequentBudgets.map(freq => {
              const theme = getCategoryTheme(freq.category);
              return (
                <div 
                  key={freq.template_id}
                  className="bg-white rounded-xl p-4 shadow-sm border border-amber-200 hover:shadow-md transition-all space-y-2 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{theme.icon}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                        {freq.use_count}x usado
                      </span>
                    </div>
                    <h3 className="font-bold text-neutral-900 text-sm mt-2 line-clamp-1">{freq.name}</h3>
                    <p className="text-xs text-neutral-500">Média: {formatCurrency(freq.avg_price)}</p>
                  </div>

                  <button
                    onClick={() => navigate(`/budgets/new?templateId=${freq.template_id}`)}
                    className="w-full mt-2 py-1.5 px-3 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 shadow-sm transition-colors"
                  >
                    <Zap size={14} /> Usar Agora
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SEÇÃO 1: MEUS MODELOS DE PRODUTOS (CARDS VISUAIS) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
            <LayoutTemplate className="text-primary-600" size={20} />
            Meus Modelos de Produtos ({filteredTemplates.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredTemplates.map(tpl => {
            const theme = getCategoryTheme(tpl.category);
            const itemCount = tpl.items?.length || 0;

            return (
              <div
                key={tpl.id}
                className="bg-white rounded-2xl p-5 shadow-sm border border-neutral-200 hover:border-neutral-300 hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl bg-neutral-50 border border-neutral-100 group-hover:scale-105 transition-transform">
                      {theme.icon}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${theme.badge}`}>
                        {tpl.category}
                      </span>
                      <button
                        onClick={(e) => handleDeleteTemplate(tpl.id, e)}
                        className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Excluir modelo"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-bold text-neutral-900 text-base group-hover:text-primary-600 transition-colors line-clamp-1">
                      {tpl.name}
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Vidro: <span className="font-medium text-neutral-700">{tpl.default_glass_name || 'Nenhum'}</span>
                    </p>
                  </div>

                  <div className="text-xs font-semibold text-neutral-600 bg-neutral-50 py-1.5 px-3 rounded-lg border border-neutral-100">
                    📋 {itemCount} {itemCount === 1 ? 'item na receita' : 'itens na receita'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-100">
                  <button
                    onClick={() => handleOpenEditModal(tpl)}
                    className="w-full py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                  >
                    <Edit3 size={14} /> Editar
                  </button>

                  <button
                    onClick={() => navigate(`/budgets/new?templateId=${tpl.id}`)}
                    className="w-full py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors shadow-sm"
                  >
                    <FileText size={14} /> Usar
                  </button>
                </div>
              </div>
            );
          })}

          {filteredTemplates.length === 0 && (
            <div className="col-span-full p-12 text-center text-neutral-400 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
              Nenhum modelo de produto encontrado.
            </div>
          )}
        </div>
      </div>

      {/* SEÇÃO 2: EXEMPLOS DE SUCESSO (ORÇAMENTOS PRONTOS) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
              <Zap className="text-amber-500" size={20} />
              Exemplos de Sucesso (Orçamentos Prontos em 1 Clique)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Modelos com dimensões e itens pré-definidos para gerar o orçamento instantaneamente.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredExamples.map(ex => {
            const theme = getCategoryTheme(ex.template_category || 'BOX');

            return (
              <div
                key={ex.id}
                className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-200 hover:border-amber-300 hover:shadow-md transition-all flex flex-col justify-between space-y-4 relative group"
              >
                <button
                  onClick={e => handleDeleteExample(ex.id, e)}
                  className="absolute top-4 right-4 text-neutral-300 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                  title="Excluir exemplo"
                >
                  <Trash2 size={16} />
                </button>

                <div className="space-y-3 pr-8">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{theme.icon}</span>
                    <div>
                      <h3 className="font-bold text-neutral-900 text-base">{ex.name}</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        {ex.payment_condition || '50/50'}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-600 leading-relaxed bg-neutral-50 p-3 rounded-xl border border-neutral-100 font-medium">
                    {ex.description || `Medidas: ${ex.default_width || 200}x${ex.default_height || 200} cm | Vidro: ${ex.glass_name || 'Temperado'}`}
                  </p>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-neutral-500 font-medium">Preço Estimado:</span>
                    <span className="text-base font-extrabold text-emerald-600">
                      {formatCurrency(ex.estimated_price || 0)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-neutral-100">
                  <button
                    onClick={() => setSelectedExampleDetails(ex)}
                    className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Info size={15} /> Ver Detalhes
                  </button>

                  <button
                    onClick={() => navigate(`/budgets/new?example=${ex.id}`)}
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                  >
                    <Zap size={15} /> USAR AGORA
                  </button>
                </div>
              </div>
            );
          })}

          {filteredExamples.length === 0 && (
            <div className="col-span-full p-12 text-center text-neutral-400 bg-neutral-50 rounded-2xl border border-dashed border-neutral-200">
              Nenhum Exemplo de Sucesso cadastrado ainda. Crie um novo exemplo ou salve orçamentos frequentes.
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: EDIÇÃO RÁPIDA DE TEMPLATE */}
      {isModalOpen && editingTemplate && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-neutral-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full sm:max-w-2xl max-h-[85vh] overflow-y-auto border border-neutral-200 p-6 space-y-6">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-4">
              <h3 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
                <Settings className="text-primary-600" size={20} />
                {editingTemplate.id ? `Editar Modelo: ${editingTemplate.name}` : 'Novo Modelo de Produto'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-neutral-400 hover:text-neutral-600 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Nome do Modelo</label>
                <input
                  type="text"
                  value={editingTemplate.name}
                  onChange={e => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                  placeholder="Ex: Box de Correr 4 Folhas"
                  className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900 min-h-[44px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Categoria</label>
                  <select
                    value={editingTemplate.category}
                    onChange={e => setEditingTemplate({ ...editingTemplate, category: e.target.value })}
                    className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900 min-h-[44px]"
                  >
                    <option value="BOX">🚿 BOX</option>
                    <option value="JANELA">🪟 JANELA</option>
                    <option value="PORTA">🚪 PORTA</option>
                    <option value="ESPELHO">🪞 ESPELHO</option>
                    <option value="SACADA">🏠 SACADA</option>
                    <option value="GUARDA_CORPO">🛡️ GUARDA-CORPO</option>
                    <option value="OUTROS">📦 OUTROS</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Vidro Padrão</label>
                  <select
                    value={editingTemplate.default_glass_id || ''}
                    onChange={e => setEditingTemplate({ ...editingTemplate, default_glass_id: e.target.value })}
                    className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900 min-h-[44px]"
                  >
                    <option value="">Nenhum (Escolher no momento)</option>
                    {glassPrices.map(g => (
                      <option key={g.id} value={g.id}>{g.name} - {formatCurrency(g.sell_price)}/m²</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* LISTA DE ITENS DA RECEITA */}
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-2">
                  Itens da Receita ({editingTemplate.items?.length || 0})
                </label>

                <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-2 max-h-56 overflow-y-auto">
                  {(editingTemplate.items || []).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-neutral-200 text-xs font-medium">
                      <div className="flex items-center gap-2">
                        <Check size={16} className="text-emerald-600" />
                        <span className="font-bold text-neutral-800">{item.product_name || item.product_id}</span>
                        <span className="text-[10px] bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-500 uppercase">{item.item_type}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleItem(idx)}
                        className="text-red-500 hover:text-red-700 font-bold p-1 min-h-[36px]"
                      >
                        Remover
                      </button>
                    </div>
                  ))}

                  {(!editingTemplate.items || editingTemplate.items.length === 0) && (
                    <p className="text-xs text-neutral-400 italic text-center py-2">Nenhum item adicionado à receita.</p>
                  )}
                </div>

                {/* ADICIONAR NOVO ITEM DROP DOWN */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    onChange={e => {
                      if (!e.target.value) return;
                      const acc = accessories.find(a => a.id === e.target.value);
                      if (acc) handleAddItemToRecipe('ACESSORIO', acc.id, acc.name);
                      e.target.value = '';
                    }}
                    className="p-3 bg-white border border-neutral-200 rounded-xl text-xs font-medium min-h-[44px] w-full"
                  >
                    <option value="">+ Adicionar Acessório</option>
                    {accessories.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>

                  <select
                    onChange={e => {
                      if (!e.target.value) return;
                      const lab = laborPrices.find(l => l.id === e.target.value);
                      if (lab) handleAddItemToRecipe('MAO_DE_OBRA', lab.id, lab.name);
                      e.target.value = '';
                    }}
                    className="p-3 bg-white border border-neutral-200 rounded-xl text-xs font-medium min-h-[44px] w-full"
                  >
                    <option value="">+ Adicionar Mão de Obra</option>
                    {laborPrices.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>

                  <select
                    onChange={e => {
                      if (!e.target.value) return;
                      const gl = glassPrices.find(g => g.id === e.target.value);
                      if (gl) handleAddItemToRecipe('VIDRO', gl.id, gl.name);
                      e.target.value = '';
                    }}
                    className="p-3 bg-white border border-neutral-200 rounded-xl text-xs font-medium min-h-[44px] w-full"
                  >
                    <option value="">+ Adicionar Vidro</option>
                    {glassPrices.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pt-4 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-bold min-h-[44px] w-full sm:w-auto"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleSaveTemplate}
                className="px-5 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm min-h-[44px] w-full sm:w-auto"
              >
                💾 Salvar Modelo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: CRIAR NOVO EXEMPLO DE SUCESSO */}
      {isExampleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-neutral-900/60 p-0 sm:p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl max-w-lg w-full max-h-[85vh] overflow-y-auto border border-neutral-200 p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h3 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
                <Zap className="text-amber-500" size={20} />
                Novo Exemplo de Sucesso
              </h3>
              <button onClick={() => setIsExampleModalOpen(false)} className="text-neutral-400 hover:text-neutral-600">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Nome do Exemplo</label>
                <input
                  type="text"
                  placeholder="Ex: Box Banheiro Casal Padrão"
                  value={newExampleData.name}
                  onChange={e => setNewExampleData({ ...newExampleData, name: e.target.value })}
                  className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Modelo Base (Template)</label>
                <select
                  value={newExampleData.template_id}
                  onChange={e => setNewExampleData({ ...newExampleData, template_id: e.target.value })}
                  className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900"
                >
                  <option value="">Selecione um Modelo...</option>
                  {templates.map(t => <option key={t.id} value={t.id}>{t.name} ({t.category})</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Largura Padrão (cm)</label>
                  <input
                    type="number"
                    value={newExampleData.default_width}
                    onChange={e => setNewExampleData({ ...newExampleData, default_width: Number(e.target.value) })}
                    className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Altura Padrão (cm)</label>
                  <input
                    type="number"
                    value={newExampleData.default_height}
                    onChange={e => setNewExampleData({ ...newExampleData, default_height: Number(e.target.value) })}
                    className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Vidro Padrão</label>
                  <select
                    value={newExampleData.default_glass_id}
                    onChange={e => setNewExampleData({ ...newExampleData, default_glass_id: e.target.value })}
                    className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900"
                  >
                    <option value="">Selecione o Vidro...</option>
                    {glassPrices.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Preço Estimado (R$)</label>
                  <input
                    type="number"
                    value={newExampleData.estimated_price}
                    onChange={e => setNewExampleData({ ...newExampleData, estimated_price: Number(e.target.value) })}
                    placeholder="2800"
                    className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl font-medium text-neutral-900"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsExampleModalOpen(false)}
                className="px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-bold"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleSaveExample}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                ⚡ Criar Exemplo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DETALHES DO EXEMPLO */}
      {selectedExampleDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/60 p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-neutral-200 p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-neutral-100 pb-3">
              <h3 className="text-lg font-bold text-neutral-900 flex items-center gap-2">
                📋 Detalhes do Exemplo
              </h3>
              <button onClick={() => setSelectedExampleDetails(null)} className="text-neutral-400 hover:text-neutral-600">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <h4 className="font-bold text-neutral-900 text-base">{selectedExampleDetails.name}</h4>
              <p className="text-xs text-neutral-600 bg-neutral-50 p-3 rounded-xl border border-neutral-100">
                {selectedExampleDetails.description || 'Sem descrição.'}
              </p>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 bg-neutral-50 rounded-lg">
                  <span className="text-neutral-400 block font-bold uppercase text-[10px]">Modelo Base</span>
                  <span className="font-bold text-neutral-800">{selectedExampleDetails.template_name || 'Geral'}</span>
                </div>
                <div className="p-2.5 bg-neutral-50 rounded-lg">
                  <span className="text-neutral-400 block font-bold uppercase text-[10px]">Vidro</span>
                  <span className="font-bold text-neutral-800">{selectedExampleDetails.glass_name || 'Padrão'}</span>
                </div>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-xs text-neutral-500">Preço Médio Estimado:</span>
                <span className="text-lg font-extrabold text-emerald-600">
                  {formatCurrency(selectedExampleDetails.estimated_price || 0)}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-100 flex justify-end gap-2">
              <button
                onClick={() => setSelectedExampleDetails(null)}
                className="px-4 py-2 bg-neutral-100 text-neutral-700 rounded-xl text-xs font-bold"
              >
                Fechar
              </button>
              <button
                onClick={() => {
                  const id = selectedExampleDetails.id;
                  setSelectedExampleDetails(null);
                  navigate(`/budgets/new?example=${id}`);
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-sm"
              >
                <Zap size={14} /> USAR AGORA
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
