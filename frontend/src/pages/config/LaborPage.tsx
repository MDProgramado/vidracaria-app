import React, { useEffect, useState } from 'react';
import { useConfigStore } from '../../stores/configStore';
import { LaborPrice, configService } from '../../services/configService';
import { Hammer, Plus, Edit2, Check } from 'lucide-react';

export const LaborPage: React.FC = () => {
  const { laborPrices, isLoading, error, fetchLaborPrices } = useConfigStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<LaborPrice>>({});

  useEffect(() => {
    fetchLaborPrices();
  }, [fetchLaborPrices]);

  const handleEdit = (labor: LaborPrice) => {
    setEditingId(labor.id);
    setEditForm(labor);
  };

  const formatCurrency = (val: number) => {
    return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const handleSave = async (id: string) => {
    try {
      await configService.updateLaborPrice(id, editForm);
      setEditingId(null);
      fetchLaborPrices();
    } catch (e) {
      alert('Erro ao salvar');
    }
  };

  const handleCreate = async () => {
    try {
      await configService.createLaborPrice({
        name: 'Nova Mão de Obra',
        charge_type: 'POR_M2',
        base_price: 0,
      });
      fetchLaborPrices();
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
            <Hammer className="text-primary-600" size={24} />
            Mão de Obra
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Gerencie os valores e tipos de cobrança para mão de obra.</p>
        </div>
        <button 
          onClick={handleCreate}
          className="bg-primary-600 hover:bg-primary-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2 text-sm"
        >
          <Plus size={18} />
          Nova Mão de Obra
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr className="text-neutral-500 text-xs uppercase tracking-wider">
                <th className="px-6 py-4 font-semibold">Serviço</th>
                <th className="px-6 py-4 font-semibold">Tipo de Cobrança</th>
                <th className="px-6 py-4 font-semibold text-right">Preço Base</th>
                <th className="px-6 py-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {laborPrices.map((labor) => {
                const isEditing = editingId === labor.id;
                return (
                  <tr key={labor.id} className={`hover:bg-neutral-50/50 transition-colors ${isEditing ? 'bg-primary-50/30' : 'bg-white'}`}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {isEditing ? (
                        <input 
                          type="text" 
                          value={editForm.name || ''} 
                          onChange={e => setEditForm({...editForm, name: e.target.value})}
                          className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500"
                        />
                      ) : (
                        <span className="text-sm font-semibold text-neutral-900">{labor.name}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {isEditing ? (
                        <select 
                          value={editForm.charge_type || 'POR_M2'} 
                          onChange={e => setEditForm({...editForm, charge_type: e.target.value as LaborPrice['charge_type']})}
                          className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500"
                        >
                          <option value="POR_M2">Por M²</option>
                          <option value="POR_UNIDADE">Por Unidade</option>
                          <option value="VALOR_FIXO">Valor Fixo</option>
                          <option value="POR_METRO_LINEAR">Por Metro Linear</option>
                        </select>
                      ) : (
                        <span className="text-sm font-medium text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded">{labor.charge_type}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      {isEditing ? (
                        <input 
                          type="number" 
                          step="0.01"
                          value={editForm.base_price || 0} 
                          onChange={e => setEditForm({...editForm, base_price: Number(e.target.value)})}
                          className="w-32 px-3 py-1.5 bg-white border border-neutral-200 rounded-md text-sm text-right text-neutral-900 focus:ring-primary-500 focus:border-primary-500 inline-block"
                        />
                      ) : (
                        <span className="text-sm font-bold text-neutral-900">{formatCurrency(Number(labor.base_price))}</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      {isEditing ? (
                        <button 
                          onClick={() => handleSave(labor.id)}
                          className="text-success hover:text-emerald-700 bg-success/10 hover:bg-success/20 px-3 py-1.5 rounded-md transition-colors inline-flex items-center gap-1.5"
                        >
                          <Check size={14} /> Salvar
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleEdit(labor)}
                          className="text-primary-600 hover:text-primary-800 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-md transition-colors inline-flex items-center gap-1.5"
                        >
                          <Edit2 size={14} /> Editar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {laborPrices.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-neutral-500">
                    Nenhuma mão de obra cadastrada.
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
