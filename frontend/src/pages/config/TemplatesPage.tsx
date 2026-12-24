import React, { useEffect, useState } from 'react';
import { useConfigStore } from '../../stores/configStore';
import { LayoutTemplate, ChevronDown, ChevronUp } from 'lucide-react';

export const TemplatesPage: React.FC = () => {
  const { templates, isLoading, error, fetchTemplates } = useConfigStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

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

  const toggleExpand = (id: string) => {
    if (expandedId === id) setExpandedId(null);
    else setExpandedId(id);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <LayoutTemplate className="text-primary-600" size={24} />
            Modelos de Produtos (Templates)
          </h1>
          <p className="text-neutral-500 text-sm mt-1">Veja a receita e os itens padrões de cada modelo cadastrado.</p>
        </div>
      </div>

      <div className="space-y-4">
        {templates.map((tpl) => (
          <div key={tpl.id} className="bg-white rounded-xl shadow-sm border border-neutral-200 overflow-hidden transition-all">
            <div 
              className="px-6 py-5 flex justify-between items-center cursor-pointer hover:bg-neutral-50/50 transition-colors"
              onClick={() => toggleExpand(tpl.id)}
            >
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-lg font-bold text-neutral-900">{tpl.name}</h3>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${tpl.is_active ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                    {tpl.is_active ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
                <p className="text-sm text-neutral-500">
                  <span className="font-medium text-neutral-700">Categoria:</span> {tpl.category} 
                  <span className="mx-2 text-neutral-300">•</span> 
                  <span className="font-medium text-neutral-700">Vidro Padrão:</span> {tpl.default_glass_name || 'Nenhum'}
                </p>
              </div>
              <div className="text-neutral-400">
                {expandedId === tpl.id ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
              </div>
            </div>

            {expandedId === tpl.id && (
              <div className="border-t border-neutral-200 bg-neutral-50/50 p-6 animate-fade-in">
                <h4 className="text-sm font-bold text-neutral-900 mb-4">Itens da Receita</h4>
                {tpl.items && tpl.items.length > 0 ? (
                  <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
                    <table className="min-w-full text-sm text-left">
                      <thead className="text-xs text-neutral-500 uppercase tracking-wider bg-neutral-50 border-b border-neutral-200">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Tipo</th>
                          <th className="px-5 py-3 font-semibold">Produto</th>
                          <th className="px-5 py-3 font-semibold">Cálculo de Qtd</th>
                          <th className="px-5 py-3 font-semibold">Valor Base</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {tpl.items.map((item, index) => (
                          <tr key={item.id || index} className="hover:bg-neutral-50/50">
                            <td className="px-5 py-3">
                              <span className="bg-neutral-100 text-neutral-600 px-2 py-1 rounded text-xs font-medium">
                                {item.item_type}
                              </span>
                            </td>
                            <td className="px-5 py-3 font-medium text-neutral-900">{item.product_name}</td>
                            <td className="px-5 py-3 text-neutral-600">{item.quantity_type}</td>
                            <td className="px-5 py-3 text-neutral-600 font-mono">{item.quantity_value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-neutral-500 italic bg-white p-4 rounded-lg border border-neutral-200 text-center">Nenhum item configurado nesta receita.</p>
                )}
              </div>
            )}
          </div>
        ))}
        
        {templates.length === 0 && !isLoading && (
          <div className="text-center py-12 bg-white rounded-xl border border-neutral-200 border-dashed">
            <LayoutTemplate size={48} className="mx-auto text-neutral-300 mb-4" />
            <p className="text-neutral-500">Nenhum template cadastrado.</p>
          </div>
        )}
      </div>
    </div>
  );
};
