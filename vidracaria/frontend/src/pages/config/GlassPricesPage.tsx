import React, { useEffect, useState } from 'react';
import { useConfigStore } from '../../stores/configStore';
import { GlassPrice, configService } from '../../services/configService';
import { Layers, Plus, Edit2, Check } from 'lucide-react';

export const GlassPricesPage: React.FC = () => {
  const { glassPrices, isLoading, error, fetchGlassPrices } = useConfigStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<GlassPrice>>({});

  useEffect(() => {
    fetchGlassPrices();
  }, [fetchGlassPrices]);

  const handleEdit = (glass: GlassPrice) => {
    setEditingId(glass.id);
    setEditForm(glass);
  };

  const formatCurrency = (val: number) => {
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const handleSave = async (id: string) => {
    try {
      await configService.updateGlassPrice(id, editForm);
      setEditingId(null);
      fetchGlassPrices();
    } catch (e) {
      alert('Erro ao salvar');
    }
  };

  const handleCreate = async () => {
    try {
      await configService.createGlassPrice({
        name: 'Novo Vidro',
        category: 'Comum',
        thickness_mm: 4,
        cost_price: 0,
        sell_price: 0,
      });
      fetchGlassPrices();
    } catch (e) {
      alert('Erro ao criar');
    }
  };

  if (isLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
      </div>
    );
  }
  
  if (error) {
    return <div className="p-8 text-danger font-medium bg-danger/10 rounded-xl">Erro: {error}</div>;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <Layers className="text-primary-600" size={24} />
            Preços de Vidros
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Gerencie a tabela de preços e espessuras dos vidros.</p>
        </div>
        <button 
          onClick={handleCreate}
          className="bg-primary-600 hover:bg-primary-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2 text-sm"
        >
          <Plus size={18} />
          Novo Vidro
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Nome</th>
                <th className="px-6 py-4 font-semibold">Categoria</th>
                <th className="px-6 py-4 font-semibold text-center">Espessura</th>
                <th className="px-6 py-4 font-semibold text-right">Custo</th>
                <th className="px-6 py-4 font-semibold text-right">Venda</th>
                <th className="px-6 py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {glassPrices.map((glass) => {
                const isEditing = editingId === glass.id;
                return (
                  <tr key={glass.id} className={`hover:bg-neutral-50/50 transition-colors ${isEditing ? 'bg-primary-50/30' : 'bg-white'}`}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {isEditing ? (
                        <input 
                          type="text" 
                          value={editForm.name || ''} 
                          onChange={e => setEditForm({...editForm, name: e.target.value})}
                          className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500"
                        />
                      ) : (
                        <span className="text-sm font-semibold text-neutral-900">{glass.name}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {isEditing ? (
                        <input 
                          type="text" 
                          value={editForm.category || ''} 
                          onChange={e => setEditForm({...editForm, category: e.target.value})}
                          className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500"
                        />
                      ) : (
                        <span className="text-sm font-medium text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded">{glass.category}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      {isEditing ? (
                        <input 
                          type="number" 
                          value={editForm.thickness_mm || 0} 
                          onChange={e => setEditForm({...editForm, thickness_mm: Number(e.target.value)})}
                          className="w-20 px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-center text-neutral-900 focus:ring-primary-500 focus:border-primary-500 inline-block"
                        />
                      ) : (
                        <span className="text-sm font-medium text-neutral-600">{glass.thickness_mm} mm</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      {isEditing ? (
                        <input 
                          type="number" 
                          step="0.01"
                          value={editForm.cost_price || 0} 
                          onChange={e => setEditForm({...editForm, cost_price: Number(e.target.value)})}
                          className="w-24 px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-right text-neutral-900 focus:ring-primary-500 focus:border-primary-500 inline-block"
                        />
                      ) : (
                        <span className="text-sm text-neutral-500">{formatCurrency(Number(glass.cost_price))}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      {isEditing ? (
                        <input 
                          type="number" 
                          step="0.01"
                          value={editForm.sell_price || 0} 
                          onChange={e => setEditForm({...editForm, sell_price: Number(e.target.value)})}
                          className="w-24 px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-right text-neutral-900 focus:ring-primary-500 focus:border-primary-500 inline-block"
                        />
                      ) : (
                        <span className="text-sm font-bold text-neutral-900">{formatCurrency(Number(glass.sell_price))}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      {isEditing ? (
                        <button 
                          onClick={() => handleSave(glass.id)}
                          className="text-success hover:text-emerald-700 bg-success/10 hover:bg-success/20 px-3 py-1.5 rounded-md transition-colors inline-flex items-center gap-1.5"
                        >
                          <Check size={14} /> Salvar
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleEdit(glass)}
                          className="text-primary-600 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-md transition-colors inline-flex items-center gap-1.5"
                        >
                          <Edit2 size={14} /> Editar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {glassPrices.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-neutral-500">
                    Nenhum vidro cadastrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
