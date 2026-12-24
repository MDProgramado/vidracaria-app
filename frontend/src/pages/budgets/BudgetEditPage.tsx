import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBudgetStore } from '../../stores/budgetStore';
import { BudgetItem } from '../../services/budgetService';
import { Save, X, Plus, Trash2 } from 'lucide-react';
import { ItemImagesPanel } from '../../components/budgets/ItemImagesPanel';

export const BudgetEditPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBudget, fetchBudget, updateBudget, isLoading, error } = useBudgetStore();

  const [items, setItems] = useState<BudgetItem[]>([]);
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED' | null>(null);
  const [discountValue, setDiscountValue] = useState<number>(0);

  useEffect(() => {
    if (id) {
      fetchBudget(id).then(() => {
        const b = useBudgetStore.getState().currentBudget;
        if (b) {
          setItems(b.items || []);
          setDiscountType(b.discount_type || null);
          setDiscountValue(b.discount_value || 0);
        }
      });
    }
  }, [id, fetchBudget]);

  if (isLoading && !currentBudget) {
    return (
      <div className="h-full w-full flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
      </div>
    );
  }
  
  if (error) return <div className="p-8 text-center text-red-500 font-medium">Erro: {error}</div>;

  const handleItemChange = (index: number, field: keyof BudgetItem, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    // recalculate total
    if (field === 'quantity' || field === 'unit_price') {
      newItems[index].total_price = Number(newItems[index].quantity) * Number(newItems[index].unit_price);
    }
    setItems(newItems);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };
  
  const handleAddItem = () => {
    setItems([...items, { description: '', quantity: 1, unit_price: 0, total_price: 0, unit: 'un', item_type: 'VIDRO', is_custom: true }]);
  };

  const subtotal = items.reduce((acc, item) => acc + (item.total_price || 0), 0);
  const discountAmount = discountType === 'PERCENT' ? subtotal * (discountValue / 100) : discountValue;
  const total = subtotal - discountAmount;

  const handleSave = async () => {
    if (!id) return;
    try {
      await updateBudget(id, {
        items,
        discount_type: discountType,
        discount_value: discountValue
      });
      navigate(`/budgets/${id}`);
    } catch (e) {
      alert("Erro ao salvar.");
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">Editar Orçamento <span className="text-neutral-500 font-normal">#{id}</span></h1>
          <p className="text-neutral-500 text-sm mt-1">Modifique os itens e os valores do orçamento.</p>
        </div>
        
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <button 
            onClick={() => navigate(`/budgets/${id}`)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-white border border-neutral-200 text-neutral-700 px-4 py-2.5 rounded-lg shadow-sm hover:bg-neutral-50 hover:text-neutral-900 transition-colors text-sm font-medium"
          >
            <X size={16} />
            Cancelar
          </button>
          <button 
            onClick={handleSave}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-primary-600 text-white px-6 py-2.5 rounded-lg shadow-sm hover:bg-primary-700 transition-colors text-sm font-medium"
          >
            <Save size={16} />
            Salvar Alterações
          </button>
        </div>
      </div>

      {items.some(item => item.ai_suggested) && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3 shadow-sm">
          <span className="text-lg shrink-0">⚠️</span>
          <div>
            <p className="text-red-800 font-semibold text-sm">
              Este orçamento contém preços sugeridos pela IA. Revise antes de enviar ao cliente.
            </p>
            <p className="text-red-700 text-xs mt-0.5">
              Ao salvar este orçamento a marcação de sugestão da IA é removida automaticamente.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
            <div className="border-b border-neutral-200 px-6 py-4 flex justify-between items-center bg-neutral-50/50">
              <h2 className="font-semibold text-neutral-900">Itens do Orçamento</h2>
              <button 
                onClick={handleAddItem}
                className="flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:text-primary-700 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-md transition-colors"
              >
                <Plus size={14} /> Adicionar Item
              </button>
            </div>
            
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Descrição</th>
                    <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider w-24">Qtd</th>
                    <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider w-32">V. Unitário</th>
                    <th className="px-6 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider w-32">Total</th>
                    <th className="px-4 py-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {items.map((item, index) => (
                    <tr key={index} className="bg-white hover:bg-neutral-50/50 transition-colors">
                      <td className="p-4">
                        <textarea 
                          rows={2}
                          value={item.description}
                          onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                          className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 transition-colors resize-y min-h-[42px]"
                          placeholder="Descrição do item..."
                        />
                      </td>
                      <td className="p-4 align-top">
                        <input 
                          type="number" 
                          step="0.01"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 transition-colors text-center"
                        />
                      </td>
                      <td className="p-4 align-top">
                        <input 
                          type="number" 
                          step="0.01"
                          value={item.unit_price}
                          onChange={(e) => handleItemChange(index, 'unit_price', parseFloat(e.target.value) || 0)}
                          className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 transition-colors text-right"
                        />
                      </td>
                      <td className="p-4 align-top pt-6 text-right font-medium text-neutral-900 text-sm">
                        R$ {Number(item.total_price || 0).toFixed(2)}
                      </td>
                      <td className="p-4 align-top pt-5 text-center">
                        <button 
                          onClick={() => handleRemoveItem(index)}
                          className="text-neutral-400 hover:text-danger hover:bg-danger/10 p-1.5 rounded-md transition-colors"
                          title="Remover item"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  
                  {items.length === 0 && (
                     <tr>
                        <td colSpan={5} className="p-8 text-center text-neutral-500">
                          Nenhum item adicionado ao orçamento ainda.
                        </td>
                     </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="block md:hidden p-4 space-y-4">
              {items.map((item, index) => (
                <div key={index} className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-3 relative">
                  <div className="flex justify-between items-center pb-2 border-b border-neutral-200">
                    <span className="text-xs font-bold text-neutral-500 uppercase">Item #{index + 1}</span>
                    <button 
                      onClick={() => handleRemoveItem(index)}
                      className="text-red-600 hover:bg-red-50 p-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold"
                    >
                      <Trash2 size={16} /> Excluir
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Descrição do Item</label>
                    <textarea 
                      rows={2}
                      value={item.description}
                      onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                      className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5"
                      placeholder="Ex: Vidro Temperado 8mm incolor..."
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Quantidade</label>
                      <input 
                        type="number" 
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                        className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm font-semibold rounded-lg p-2.5 text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1">Valor Unitário (R$)</label>
                      <input 
                        type="number" 
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) => handleItemChange(index, 'unit_price', parseFloat(e.target.value) || 0)}
                        className="w-full bg-white border border-neutral-300 text-neutral-900 text-sm font-semibold rounded-lg p-2.5 text-right"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-200/80 flex justify-between items-center">
                    <span className="text-xs font-bold text-neutral-500 uppercase">Subtotal do Item</span>
                    <span className="text-base font-bold text-neutral-900">R$ {Number(item.total_price || 0).toFixed(2)}</span>
                  </div>
                </div>
              ))}

              {items.length === 0 && (
                <div className="p-8 text-center text-neutral-500">
                  Nenhum item adicionado ao orçamento ainda.
                </div>
              )}
            </div>
          </div>

          {/* FOTOS POR ITEM (status + foto do ambiente por item) */}
          <ItemImagesPanel
            items={items}
            loadingStatus={!!isLoading}
            onStatusChange={() => {}}
          />
        </div>

        <div className="space-y-6 lg:sticky lg:top-6">
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
            <div className="border-b border-neutral-200 px-6 py-4 bg-neutral-50/50">
              <h2 className="font-semibold text-neutral-900">Resumo Financeiro</h2>
            </div>
            
            <div className="p-6">
              <div className="flex justify-between items-center py-2 text-neutral-600 mb-4">
                <span className="text-sm">Subtotal</span>
                <span className="font-medium text-neutral-900">R$ {subtotal.toFixed(2)}</span>
              </div>

              <div className="py-5 border-y border-neutral-100 mb-4 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-2">Aplicar Desconto</label>
                  <div className="flex gap-2">
                    <select 
                      value={discountType || ''} 
                      onChange={(e) => setDiscountType((e.target.value as any) || null)}
                      className="bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 flex-1 transition-colors"
                    >
                      <option value="">Nenhum</option>
                      <option value="PERCENT">Porcentagem (%)</option>
                      <option value="FIXED">Valor Fixo (R$)</option>
                    </select>
                    <input 
                      type="number" 
                      value={discountValue}
                      onChange={(e) => setDiscountValue(parseFloat(e.target.value))}
                      disabled={!discountType}
                      className="bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2.5 w-24 transition-colors text-right disabled:bg-neutral-50 disabled:text-neutral-400"
                    />
                  </div>
                </div>
                
                {discountType && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-neutral-500">Valor do Desconto</span>
                    <span className="font-medium text-danger">
                      - R$ {discountAmount.toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="font-bold text-neutral-900 tracking-tight text-lg">TOTAL</span>
                <span className="font-bold text-primary-600 tracking-tight text-2xl">R$ {total.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
