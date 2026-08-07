import React, { useEffect, useState } from 'react';
import { useConfigStore } from '../../stores/configStore';
import { configService, CompanySettings } from '../../services/configService';
import { formatPhone } from '../../utils/formatters';
import { Building2, Settings2, Save } from 'lucide-react';

export const CompanyPage: React.FC = () => {
  const { company, parameters, isLoading, error, fetchCompany, fetchParameters } = useConfigStore();
  const [compForm, setCompForm] = useState<Partial<CompanySettings>>({});
  const [paramForm, setParamForm] = useState<Record<string, any>>({});

  useEffect(() => {
    fetchCompany();
    fetchParameters();
  }, [fetchCompany, fetchParameters]);

  useEffect(() => {
    if (company) {
      setCompForm({
        ...company,
        phone: company.phone ? formatPhone(company.phone) : ''
      });
    }
  }, [company]);

  useEffect(() => {
    if (parameters) setParamForm(parameters);
  }, [parameters]);

  const handleSaveCompany = async () => {
    try {
      await configService.updateCompany(compForm);
      alert('Empresa salva com sucesso!');
      fetchCompany();
    } catch (e) {
      alert('Erro ao salvar empresa');
    }
  };

  const handleSaveParams = async () => {
    try {
      await configService.updateParameters(paramForm);
      alert('Parâmetros salvos com sucesso!');
      fetchParameters();
    } catch (e) {
      alert('Erro ao salvar parâmetros');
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
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
          <Settings2 className="text-primary-600" size={24} />
          Configurações Gerais
        </h1>
        <p className="text-neutral-500 text-sm mt-1">Gerencie os dados da empresa e parâmetros do sistema.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Dados da Empresa */}
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex flex-col">
          <div className="flex items-center gap-2 text-neutral-900 font-bold mb-6">
            <Building2 size={20} className="text-primary-600" />
            <h2>Dados da Empresa</h2>
          </div>
          
          <div className="space-y-5 flex-1">
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Nome da Empresa</label>
              <input 
                type="text" 
                value={compForm.name || ''} 
                onChange={e => setCompForm({...compForm, name: e.target.value})}
                className="w-full px-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm" 
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">CNPJ</label>
              <input 
                type="text" 
                value={compForm.cnpj || ''} 
                onChange={e => setCompForm({...compForm, cnpj: e.target.value})}
                className="w-full px-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm" 
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Telefone</label>
              <input 
                type="text" 
                value={compForm.phone || ''} 
                onChange={e => setCompForm({...compForm, phone: formatPhone(e.target.value)})}
                className="w-full px-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm" 
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Logo URL</label>
              <input 
                type="text" 
                value={compForm.logo_url || ''} 
                onChange={e => setCompForm({...compForm, logo_url: e.target.value})}
                className="w-full px-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm font-mono text-sm" 
                placeholder="https://..."
              />
            </div>
          </div>
          
          <div className="mt-8 pt-6 border-t border-neutral-100 flex justify-end">
            <button 
              onClick={handleSaveCompany} 
              className="bg-primary-600 hover:bg-primary-700 text-white font-medium px-5 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2"
            >
              <Save size={18} />
              Salvar Empresa
            </button>
          </div>
        </div>

        {/* Parâmetros do Sistema */}
        <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6 flex flex-col">
          <div className="flex items-center gap-2 text-neutral-900 font-bold mb-6">
            <Settings2 size={20} className="text-primary-600" />
            <h2>Parâmetros do Sistema</h2>
          </div>
          
          <div className="space-y-5 flex-1">
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Arredondamento CM (ex: 0.5)</label>
              <input 
                type="number" step="0.1"
                value={paramForm.rounding_cm || 0} 
                onChange={e => setParamForm({...paramForm, rounding_cm: Number(e.target.value)})}
                className="w-full px-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm" 
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Margem Perda Lista de Compras (%)</label>
              <div className="relative">
                <input 
                  type="number" 
                  value={paramForm.margin_waste_pct || 0} 
                  onChange={e => setParamForm({...paramForm, margin_waste_pct: Number(e.target.value)})}
                  className="w-full px-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm pr-10" 
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 font-medium">%</span>
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Valor Mínimo Orçamento (R$)</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 font-medium">R$</span>
                <input 
                  type="number" 
                  value={paramForm.min_budget_value || 0} 
                  onChange={e => setParamForm({...paramForm, min_budget_value: Number(e.target.value)})}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm" 
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1.5">Validade Padrão de Orçamentos (Dias)</label>
              <input 
                type="number" 
                value={paramForm.default_validity_days || 0} 
                onChange={e => setParamForm({...paramForm, default_validity_days: Number(e.target.value)})}
                className="w-full px-4 py-2.5 bg-white border border-neutral-200 rounded-lg text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm" 
              />
            </div>
          </div>
          
          <div className="mt-8 pt-6 border-t border-neutral-100 flex justify-end">
            <button 
              onClick={handleSaveParams} 
              className="bg-primary-600 hover:bg-primary-700 text-white font-medium px-5 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2"
            >
              <Save size={18} />
              Salvar Parâmetros
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
