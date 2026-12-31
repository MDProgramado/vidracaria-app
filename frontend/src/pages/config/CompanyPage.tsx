import React, { useEffect, useState, useMemo } from 'react';
import { useConfigStore } from '../../stores/configStore';
import { LinkDePrivacidade } from '../../components/gdpr/LinkDePrivacidade';
import { configService, CompanySettings, fiscalService, FiscalConfig, FiscalValidation } from '../../services/configService';
import { formatPhone, formatCPF, formatCNPJ } from '../../utils/formatters';
import { 
  Building2, Settings2, Save, DollarSign, QrCode, CreditCard, 
  CheckCircle2, AlertCircle, MessageSquare, Copy, Check, Info, FileText, Upload
} from 'lucide-react';

export const CompanyPage: React.FC = () => {
  const { company, parameters, isLoading, error, fetchCompany, fetchParameters } = useConfigStore();
  const [compForm, setCompForm] = useState<Partial<CompanySettings>>({});
  const [paramForm, setParamForm] = useState<Record<string, any>>({});
  
  const [isSavingCompany, setIsSavingCompany] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);

  // Fiscal State
  const [fiscalForm, setFiscalForm] = useState<Partial<FiscalConfig>>({
    ambiente: 'homologacao',
    regime_tributario: 'SIMPLES'
  });
  const [fiscalValidation, setFiscalValidation] = useState<FiscalValidation | null>(null);
  const [isSavingFiscal, setIsSavingFiscal] = useState(false);
  const [certTestResult, setCertTestResult] = useState<{valid: boolean; message: string} | null>(null);
  const [isUploadingCert, setIsUploadingCert] = useState(false);
  const certFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const loadFiscal = async () => {
    try {
      const res = await fiscalService.getConfig();
      if (res.config) setFiscalForm(res.config);
      setFiscalValidation(res.validation);
    } catch (e) {
      console.error('Error loading fiscal config', e);
    }
  };

  useEffect(() => {
    fetchCompany();
    fetchParameters();
    loadFiscal();
  }, [fetchCompany, fetchParameters]);

  useEffect(() => {
    if (company) {
      setCompForm({
        ...company,
        pix_key_type: company.pix_key_type || 'cpf',
        bank_account_type: company.bank_account_type || 'corrente',
        default_payment_method: company.default_payment_method || 'PIX',
        price_profile: company.price_profile || 'PADRAO',
        phone: company.phone ? formatPhone(company.phone) : ''
      });
    }
  }, [company]);

  useEffect(() => {
    if (parameters) setParamForm(parameters);
  }, [parameters]);

  // Dynamic PIX Masking & Formatting
  const handlePixTypeChange = (type: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria') => {
    let raw = compForm.pix_key || '';
    if (type === 'cpf') raw = formatCPF(raw);
    else if (type === 'cnpj') raw = formatCNPJ(raw);
    else if (type === 'telefone') raw = formatPhone(raw);
    setCompForm({ ...compForm, pix_key_type: type, pix_key: raw });
  };

  const handlePixKeyInput = (val: string) => {
    const type = compForm.pix_key_type || 'cpf';
    let formatted = val;
    if (type === 'cpf') formatted = formatCPF(val);
    else if (type === 'cnpj') formatted = formatCNPJ(val);
    else if (type === 'telefone') formatted = formatPhone(val);
    setCompForm({ ...compForm, pix_key: formatted });
  };

  // Visual Validation of PIX Key
  const pixValidation = useMemo(() => {
    const key = (compForm.pix_key || '').trim();
    if (!key) return { isValid: true, message: '' }; // Allowed to be empty until saved
    const type = compForm.pix_key_type || 'cpf';
    const digits = key.replace(/\D/g, '');

    if (type === 'cpf') {
      if (digits.length === 11) return { isValid: true, message: 'CPF válido (11 dígitos)' };
      return { isValid: false, message: `CPF incompleto (${digits.length}/11 dígitos)` };
    }
    if (type === 'cnpj') {
      if (digits.length === 14) return { isValid: true, message: 'CNPJ válido (14 dígitos)' };
      return { isValid: false, message: `CNPJ incompleto (${digits.length}/14 dígitos)` };
    }
    if (type === 'telefone') {
      if (digits.length >= 10 && digits.length <= 11) return { isValid: true, message: 'Telefone válido com DDD' };
      return { isValid: false, message: `Telefone incompleto (${digits.length}/11 dígitos)` };
    }
    if (type === 'email') {
      const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key);
      if (isValidEmail) return { isValid: true, message: 'E-mail válido' };
      return { isValid: false, message: 'Digite um endereço de e-mail válido' };
    }
    return { isValid: true, message: 'Chave aleatória informada' };
  }, [compForm.pix_key, compForm.pix_key_type]);

  // Real-time Payment Message Preview
  const previewMessage = useMemo(() => {
    const name = compForm.name || 'Minha Vidraçaria';
    const method = compForm.default_payment_method || 'PIX';
    const pixType = (compForm.pix_key_type || 'cpf').toUpperCase();
    const pixKey = compForm.pix_key || 'XXX.XXX.XXX-XX';
    
    let paymentBlock = '';
    if (method === 'PIX') {
      paymentBlock = `📌 Dados para Pagamento:\nPIX (${pixType}): ${pixKey}`;
    } else if (method === 'TRANSFERENCIA') {
      const bName = compForm.bank_name || 'Banco Exemplo';
      const bAg = compForm.bank_agency || '0001';
      const bCc = compForm.bank_account || '12345-6';
      const bType = compForm.bank_account_type || 'corrente';
      paymentBlock = `📌 Dados para Pagamento:\nBanco: ${bName} | Ag: ${bAg} | Conta: ${bCc} (${bType})`;
    } else {
      paymentBlock = `📌 Dados para Pagamento:\nBoleto Bancário (enviado em anexo).`;
    }

    const customInst = compForm.payment_instructions ? `\n\n${compForm.payment_instructions}` : '';

    return `Olá João!\nO serviço referente à OS #0158 foi concluído. ✅\n\n💰 Valor: R$ 1.500,00\n\n${paymentBlock}${customInst}\n\nApós o pagamento, favor enviar o comprovante por este WhatsApp. Obrigado!\n— ${name}`;
  }, [compForm]);

  const handleSaveCompany = async () => {
    setIsSavingCompany(true);
    setSaveSuccessMsg(null);
    setSaveErrorMsg(null);

    try {
      if (!compForm.name || compForm.name.trim() === '') {
        throw new Error('O Nome da empresa é obrigatório.');
      }
      if (!pixValidation.isValid) {
        throw new Error(`Corrija a chave PIX: ${pixValidation.message}`);
      }

      await configService.updateCompany(compForm as CompanySettings);
      setSaveSuccessMsg('✅ Configurações financeiras e dados da empresa salvos com sucesso!');
      fetchCompany();
      setTimeout(() => setSaveSuccessMsg(null), 5000);
    } catch (e: any) {
      setSaveErrorMsg(e?.response?.data?.error || e.message || 'Erro ao salvar configurações');
    } finally {
      setIsSavingCompany(false);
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

  const handleCopyPreview = () => {
    navigator.clipboard.writeText(previewMessage);
    setCopiedPreview(true);
    setTimeout(() => setCopiedPreview(false), 2500);
  };

  const handleSaveFiscal = async () => {
    setIsSavingFiscal(true);
    try {
      const res = await fiscalService.upsertConfig(fiscalForm);
      setFiscalForm(res.config);
      setFiscalValidation(res.validation);
      setSaveSuccessMsg('✅ Configurações fiscais salvas com sucesso!');
      setTimeout(() => setSaveSuccessMsg(null), 5000);
    } catch (e: any) {
      setSaveErrorMsg(e?.response?.data?.error || e.message || 'Erro ao salvar configurações fiscais');
    } finally {
      setIsSavingFiscal(false);
    }
  };

  const handleTestCert = async () => {
    if (!fiscalForm.certificado_digital_path || !fiscalForm.certificado_password) {
      setCertTestResult({ valid: false, message: 'Preencha o caminho e a senha do certificado' });
      return;
    }
    try {
      const res = await fiscalService.testCertificate(fiscalForm.certificado_digital_path, fiscalForm.certificado_password);
      setCertTestResult({ valid: res.valid, message: res.message });
    } catch (e: any) {
      setCertTestResult({ valid: false, message: e?.response?.data?.error || e.message || 'Erro ao testar certificado' });
    }
  };

  const handleCertFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pfx') && !file.name.toLowerCase().endsWith('.p12')) {
      setCertTestResult({ valid: false, message: 'O certificado deve ser um arquivo .pfx ou .p12.' });
      return;
    }

    setIsUploadingCert(true);
    setCertTestResult(null);
    try {
      const res = await fiscalService.uploadCertificate(file);
      setFiscalForm(res.config || fiscalForm);
      setFiscalValidation(res.validation);
      setCertTestResult({ valid: true, message: `Certificado "${file.name}" enviado com sucesso.` });
    } catch (err: any) {
      setCertTestResult({ valid: false, message: err?.response?.data?.error || err.message || 'Erro ao enviar certificado' });
    } finally {
      setIsUploadingCert(false);
      if (certFileInputRef.current) certFileInputRef.current.value = '';
    }
  };

  if (isLoading) {
    return (
      <div className="h-full w-full flex items-center justify-center p-12">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-t-2 border-primary-600"></div>
      </div>
    );
  }
  
  if (error) {
    return <div className="p-8 text-red-600 font-medium bg-red-50 border border-red-200 rounded-xl">Erro ao carregar configurações: {error}</div>;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-slate-900 via-primary-900 to-indigo-950 text-white rounded-2xl p-6 sm:p-8 shadow-md">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-xl text-primary-300">
            <Settings2 size={28} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Configurações da Empresa & Pix</h1>
            <p className="text-slate-300 text-sm mt-0.5">
              Cadastre os dados da sua empresa e configure como os clientes devem realizar pagamentos (Pix / Banco).
            </p>
          </div>
        </div>
      </div>

      {/* Global Toast Messages */}
      {saveSuccessMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-xl flex items-center gap-3 shadow-sm animate-fade-in">
          <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
          <span className="font-semibold text-sm">{saveSuccessMsg}</span>
        </div>
      )}

      {saveErrorMsg && (
        <div className="p-4 bg-red-50 border border-red-300 text-red-800 rounded-xl flex items-center gap-3 shadow-sm animate-fade-in">
          <AlertCircle size={22} className="text-red-600 shrink-0" />
          <span className="font-semibold text-sm">{saveErrorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT & CENTER COLUMNS (Form Settings) */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* SEÇÃO 1: CONFIGURAÇÕES DE RECEBIMENTO & PAGAMENTO (Destaque Principal) */}
          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-2.5 text-neutral-900 font-bold text-lg">
                <DollarSign className="text-emerald-600" size={24} />
                <h2>💰 Configurações de Recebimento (Cobrança)</h2>
              </div>
              <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2.5 py-1 rounded-md border border-emerald-200">
                Financeiro & Pix
              </span>
            </div>

            {/* Selector de Método Padrão */}
            <div>
              <label className="block text-sm font-bold text-neutral-800 mb-2">
                Método Padrão de Recebimento
              </label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'PIX', label: 'PIX', icon: QrCode },
                  { id: 'TRANSFERENCIA', label: 'Transferência', icon: CreditCard },
                  { id: 'BOLETO', label: 'Boleto', icon: DollarSign }
                ].map(item => {
                  const Icon = item.icon;
                  const isSelected = (compForm.default_payment_method || 'PIX') === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCompForm({ ...compForm, default_payment_method: item.id as any })}
                      className={`flex flex-col items-center justify-center p-3.5 rounded-xl border font-bold text-xs transition-all ${
                        isSelected 
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 shadow-sm ring-2 ring-emerald-500/20' 
                          : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                      }`}
                    >
                      <Icon size={20} className={isSelected ? 'text-emerald-600' : 'text-neutral-400'} />
                      <span className="mt-1.5">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* BLOCO PIX */}
            <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <QrCode size={18} className="text-emerald-600" />
                <span>Dados da Chave PIX</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Tipo de Chave</label>
                  <select
                    value={compForm.pix_key_type || 'cpf'}
                    onChange={e => handlePixTypeChange(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm font-medium text-neutral-900 focus:ring-emerald-500 focus:border-emerald-500 shadow-sm"
                  >
                    <option value="cpf">CPF</option>
                    <option value="cnpj">CNPJ</option>
                    <option value="email">E-mail</option>
                    <option value="telefone">Telefone</option>
                    <option value="aleatoria">Chave Aleatória</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Chave PIX <span className="text-neutral-400 font-normal">(usada para cobrar o cliente)</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={compForm.pix_key || ''}
                      onChange={e => handlePixKeyInput(e.target.value)}
                      placeholder={
                        compForm.pix_key_type === 'cpf' ? '000.000.000-00' :
                        compForm.pix_key_type === 'cnpj' ? '00.000.000/0000-00' :
                        compForm.pix_key_type === 'telefone' ? '(00) 00000-0000' :
                        compForm.pix_key_type === 'email' ? 'financeiro@empresa.com' : 'Sua chave aleatória'
                      }
                      className={`w-full px-3 py-2 bg-white border rounded-lg text-sm font-mono text-neutral-900 focus:ring-2 transition-all shadow-sm ${
                        compForm.pix_key
                          ? pixValidation.isValid
                            ? 'border-emerald-400 focus:ring-emerald-500/20 text-emerald-950 font-semibold'
                            : 'border-red-400 focus:ring-red-500/20 text-red-900'
                          : 'border-neutral-200 focus:ring-emerald-500 focus:border-emerald-500'
                      }`}
                    />
                    {compForm.pix_key && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2">
                        {pixValidation.isValid ? (
                          <CheckCircle2 size={16} className="text-emerald-500" />
                        ) : (
                          <AlertCircle size={16} className="text-red-500" />
                        )}
                      </span>
                    )}
                  </div>
                  {compForm.pix_key && (
                    <p className={`text-[11px] mt-1 font-medium ${pixValidation.isValid ? 'text-emerald-600' : 'text-red-500'}`}>
                      {pixValidation.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* BLOCO DADOS BANCÁRIOS */}
            <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <CreditCard size={18} className="text-indigo-600" />
                <span>Dados Bancários (Transferência / TED)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Banco</label>
                  <input
                    type="text"
                    value={compForm.bank_name || ''}
                    onChange={e => setCompForm({ ...compForm, bank_name: e.target.value })}
                    placeholder="Ex: Itaú, Nubank, Bradesco"
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Agência</label>
                  <input
                    type="text"
                    value={compForm.bank_agency || ''}
                    onChange={e => setCompForm({ ...compForm, bank_agency: e.target.value })}
                    placeholder="Ex: 0001"
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 font-mono focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">Conta com Dígito</label>
                  <input
                    type="text"
                    value={compForm.bank_account || ''}
                    onChange={e => setCompForm({ ...compForm, bank_account: e.target.value })}
                    placeholder="Ex: 12345-6"
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 font-mono focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Tipo de Conta</label>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                    <input
                      type="radio"
                      name="bank_account_type"
                      value="corrente"
                      checked={(compForm.bank_account_type || 'corrente') === 'corrente'}
                      onChange={() => setCompForm({ ...compForm, bank_account_type: 'corrente' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    Conta Corrente
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                    <input
                      type="radio"
                      name="bank_account_type"
                      value="poupanca"
                      checked={compForm.bank_account_type === 'poupanca'}
                      onChange={() => setCompForm({ ...compForm, bank_account_type: 'poupanca' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    Conta Poupança
                  </label>
                </div>
              </div>
            </div>

            {/* INSTRUÇÕES DE PAGAMENTO */}
            <div>
              <label className="block text-xs font-bold text-neutral-800 mb-1">
                Instruções Personalizadas de Pagamento
              </label>
              <textarea
                value={compForm.payment_instructions || ''}
                onChange={e => setCompForm({ ...compForm, payment_instructions: e.target.value })}
                rows={2}
                placeholder="Ex: Favor enviar o comprovante de pagamento para este WhatsApp após a transferência."
                className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 focus:ring-emerald-500 focus:border-emerald-500 shadow-sm resize-y"
              />
            </div>
          </div>

          <LinkDePrivacidade />

          {/* SEÇÃO 2: DADOS DA EMPRESA */}
          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-2.5 text-neutral-900 font-bold text-lg border-b border-neutral-100 pb-4">
              <Building2 className="text-primary-600" size={24} />
              <h2>📋 Dados Cadastrais da Empresa</h2>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Nome Fantasia / Razão Social *</label>
                <input 
                  type="text" 
                  value={compForm.name || ''} 
                  onChange={e => setCompForm({...compForm, name: e.target.value})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="Nome da sua Vidraçaria"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">CNPJ</label>
                <input 
                  type="text" 
                  value={compForm.cnpj || ''} 
                  onChange={e => setCompForm({...compForm, cnpj: formatCNPJ(e.target.value)})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="00.000.000/0000-00"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Telefone Principal</label>
                <input 
                  type="text" 
                  value={compForm.phone || ''} 
                  onChange={e => setCompForm({...compForm, phone: formatPhone(e.target.value)})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="(00) 00000-0000"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">E-mail Comercial</label>
                <input 
                  type="email" 
                  value={compForm.email || ''} 
                  onChange={e => setCompForm({...compForm, email: e.target.value})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="contato@vidracaria.com"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Endereço Completo</label>
                <input 
                  type="text" 
                  value={compForm.address || ''} 
                  onChange={e => setCompForm({...compForm, address: e.target.value})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="Rua, número, bairro, cidade - UF"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-neutral-700 mb-1">URL da Logomarca (opcional)</label>
                <input 
                  type="text" 
                  value={compForm.logo_url || ''} 
                  onChange={e => setCompForm({...compForm, logo_url: e.target.value})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm font-mono text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="https://sua-empresa.com/logo.png"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Instagram (opcional)</label>
                <input 
                  type="text" 
                  value={compForm.instagram || ''} 
                  onChange={e => setCompForm({...compForm, instagram: e.target.value})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="@vidracaria (exibido no rodapé do orçamento)"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Nome do Responsável (opcional)</label>
                <input 
                  type="text" 
                  value={compForm.owner_name || ''} 
                  onChange={e => setCompForm({...compForm, owner_name: e.target.value})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="Nome de quem assina o orçamento"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Cargo do Responsável (opcional)</label>
                <input 
                  type="text" 
                  value={compForm.owner_role || ''} 
                  onChange={e => setCompForm({...compForm, owner_role: e.target.value})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                  placeholder="Ex: Sócio(a) / Gerente"
                />
              </div>
            </div>

            {/* BOTÃO SALVAR EMPRESA */}
            <div className="pt-6 border-t border-neutral-100 flex justify-end">
              <button 
                onClick={handleSaveCompany} 
                disabled={isSavingCompany}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl transition-all shadow-md flex items-center gap-2 text-sm"
              >
                <Save size={18} />
                {isSavingCompany ? 'Salvando...' : 'Salvar Configurações Financeiras'}
              </button>
            </div>
          </div>

          {/* SEÇÃO 2.5: PERFIL DE PREÇO (SUGESTÕES DE IA) */}
          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-2.5 text-neutral-900 font-bold text-lg">
                <DollarSign className="text-amber-500" size={24} />
                <h2>💰 Perfil de Preço</h2>
              </div>
              <span className="text-xs bg-amber-50 text-amber-700 font-semibold px-2.5 py-1 rounded-md border border-amber-200">
                Sugestões de IA
              </span>
            </div>

            <div>
              <label className="block text-sm font-bold text-neutral-800 mb-2">
                Perfil de Preço
              </label>
              <select
                value={compForm.price_profile || 'PADRAO'}
                onChange={e => setCompForm({ ...compForm, price_profile: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-amber-500 focus:border-amber-500 shadow-sm"
              >
                <option value="ECONOMICO">Econômico (-15%)</option>
                <option value="PADRAO">Padrão (preço de mercado)</option>
                <option value="PREMIUM">Premium (+20%)</option>
              </select>
              <p className="text-xs text-neutral-500 mt-2">
                Define o fator aplicado às sugestões de preço da IA quando a tabela de preços do sistema estiver vazia ou incompleta.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'ECONOMICO', label: 'Econômico', desc: 'Preços 15% abaixo do mercado. Ideal para conquistar novos clientes com volume.' },
                { id: 'PADRAO', label: 'Padrão', desc: 'Preços na média de mercado. Equilíbrio entre competitividade e margem.' },
                { id: 'PREMIUM', label: 'Premium', desc: 'Preços 20% acima do mercado. Para trabalho diferenciado e clientes exigentes.' }
              ].map(profile => {
                const isSelected = (compForm.price_profile || 'PADRAO') === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => setCompForm({ ...compForm, price_profile: profile.id as any })}
                    className={`flex flex-col items-start p-4 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'bg-amber-50 border-amber-500 shadow-sm ring-2 ring-amber-500/20'
                        : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                    }`}
                  >
                    <span className={`font-bold text-xs ${isSelected ? 'text-amber-800' : 'text-neutral-700'}`}>{profile.label}</span>
                    <span className="text-[11px] leading-snug mt-1 text-neutral-500">{profile.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-6 border-t border-neutral-100 flex justify-end">
              <button
                onClick={handleSaveCompany}
                disabled={isSavingCompany}
                className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl transition-all shadow-md flex items-center gap-2 text-sm"
              >
                <Save size={18} />
                {isSavingCompany ? 'Salvando...' : 'Salvar Perfil de Preço'}
              </button>
            </div>
          </div>

          {/* SEÇÃO 3: PARÂMETROS DO SISTEMA (OPCIONAL/SECUNDÁRIO) */}
          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-2.5 text-neutral-900 font-bold text-lg border-b border-neutral-100 pb-4">
              <Settings2 size={22} className="text-neutral-500" />
              <h2>Parâmetros Gerais do Sistema</h2>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Arredondamento CM (ex: 0.5)</label>
                <input 
                  type="number" step="0.1"
                  value={paramForm.rounding_cm || 0} 
                  onChange={e => setParamForm({...paramForm, rounding_cm: Number(e.target.value)})}
                  className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm" 
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Margem Perda Lista de Compras (%)</label>
                <div className="relative">
                  <input 
                    type="number" 
                    value={paramForm.margin_waste_pct || 0} 
                    onChange={e => setParamForm({...paramForm, margin_waste_pct: Number(e.target.value)})}
                    className="w-full px-3.5 py-2.5 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 shadow-sm pr-10" 
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 font-medium">%</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-100 flex justify-end">
              <button 
                onClick={handleSaveParams} 
                className="bg-neutral-800 hover:bg-neutral-900 text-white font-semibold px-5 py-2.5 rounded-lg transition-colors shadow-sm text-xs flex items-center gap-2"
              >
                <Save size={16} />
                Salvar Parâmetros
              </button>
            </div>
          </div>

          {/* SEÇÃO 3: CONFIGURAÇÕES FISCAIS */}
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-start justify-between mb-6 pb-4 border-b border-neutral-100">
              <div>
                <h2 className="text-lg font-bold text-neutral-800 flex items-center gap-2">
                  <FileText className="text-primary-600" size={20} />
                  Configuração Fiscal
                </h2>
                <p className="text-sm text-neutral-500 mt-1">Configurações para emissão de Notas Fiscais (NFS-e, NFe, NFC-e)</p>
              </div>
              {fiscalValidation && (
                <div className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 ${fiscalValidation.isValid ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                  {fiscalValidation.isValid ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                  {fiscalValidation.isValid ? 'Pronto para emitir' : 'Configuração incompleta'}
                </div>
              )}
            </div>

            {fiscalValidation && !fiscalValidation.isValid && (
              <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-sm flex gap-3">
                <AlertCircle className="shrink-0 text-amber-600" size={18} />
                <div>
                  <p className="font-semibold">Atenção: A emissão de notas está bloqueada.</p>
                  <p className="mt-1">Preencha os seguintes campos obrigatórios: {fiscalValidation.missingFields.join(', ')}</p>
                </div>
              </div>
            )}

            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1">Regime Tributário *</label>
                  <select 
                    value={fiscalForm.regime_tributario || ''}
                    onChange={e => setFiscalForm({...fiscalForm, regime_tributario: e.target.value as any})}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm"
                  >
                    <option value="">Selecione...</option>
                    <option value="MEI">MEI</option>
                    <option value="SIMPLES">Simples Nacional</option>
                    <option value="PRESUMIDO">Lucro Presumido</option>
                    <option value="REAL">Lucro Real</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1">Ambiente *</label>
                  <select 
                    value={fiscalForm.ambiente || 'homologacao'}
                    onChange={e => setFiscalForm({...fiscalForm, ambiente: e.target.value as any})}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm"
                  >
                    <option value="homologacao">Homologação (Testes)</option>
                    <option value="producao">Produção (Valendo)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1">Natureza da Operação *</label>
                  <input 
                    type="text" placeholder="Ex: Venda de mercadoria"
                    value={fiscalForm.natureza_operacao || ''}
                    onChange={e => setFiscalForm({...fiscalForm, natureza_operacao: e.target.value})}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1">CFOP Padrão *</label>
                  <input 
                    type="text" placeholder="Ex: 5102"
                    value={fiscalForm.cfop_default || ''}
                    onChange={e => setFiscalForm({...fiscalForm, cfop_default: e.target.value})}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-1">CST / CSOSN</label>
                  <input 
                    type="text" placeholder="Ex: 102"
                    value={fiscalForm.cst_csosn || ''}
                    onChange={e => setFiscalForm({...fiscalForm, cst_csosn: e.target.value})}
                    className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" 
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-100">
                <h3 className="text-sm font-bold text-neutral-800 mb-4">NCM (Nomenclatura Comum do Mercosul)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-neutral-700 mb-1">NCM Vidro *</label>
                    <input 
                      type="text" placeholder="Ex: 7007.29.00"
                      value={fiscalForm.ncm_vidro || ''}
                      onChange={e => setFiscalForm({...fiscalForm, ncm_vidro: e.target.value})}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-neutral-700 mb-1">NCM Box</label>
                    <input 
                      type="text" placeholder="Ex: 7007.29.00"
                      value={fiscalForm.ncm_box || ''}
                      onChange={e => setFiscalForm({...fiscalForm, ncm_box: e.target.value})}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-neutral-700 mb-1">NCM Acessórios</label>
                    <input 
                      type="text" placeholder="Ex: 8302.41.00"
                      value={fiscalForm.ncm_acessorios || ''}
                      onChange={e => setFiscalForm({...fiscalForm, ncm_acessorios: e.target.value})}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" 
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-100">
                <h3 className="text-sm font-bold text-neutral-800 mb-4">Certificado Digital (A1)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-3">
                  <div>
                    <label className="block text-sm font-semibold text-neutral-700 mb-1">Caminho do Certificado (.pfx)</label>
                    {/* Preenchido pelo envio do arquivo: o certificado fica numa pasta privada da empresa. */}
                    <input 
                      type="text" placeholder="Preenchido ao enviar o certificado"
                      value={fiscalForm.certificado_digital_path || ''}
                      readOnly
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm bg-neutral-50 text-neutral-500" 
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-neutral-700 mb-1">Senha do Certificado</label>
                    <input 
                      type="password" placeholder="••••••••"
                      value={fiscalForm.certificado_password || ''}
                      onChange={e => setFiscalForm({...fiscalForm, certificado_password: e.target.value})}
                      className="w-full px-3 py-2 border border-neutral-200 rounded-lg text-sm" 
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <button 
                    onClick={handleTestCert}
                    type="button"
                    className="bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold px-4 py-2 rounded-lg border border-neutral-300"
                  >
                    Testar Certificado
                  </button>
                  <button
                    type="button"
                    onClick={() => certFileInputRef.current?.click()}
                    disabled={isUploadingCert}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                  >
                    <Upload size={14} />
                    {isUploadingCert ? 'Enviando...' : 'Enviar Certificado .pfx/.p12'}
                  </button>
                  <input
                    ref={certFileInputRef}
                    type="file"
                    accept=".pfx,.p12,application/x-pkcs12"
                    className="hidden"
                    onChange={handleCertFileChange}
                  />
                  {certTestResult && (
                    <span className={`text-xs font-semibold ${certTestResult.valid ? 'text-emerald-600' : 'text-red-600'}`}>
                      {certTestResult.valid ? '✅ ' : '❌ '}{certTestResult.message}
                    </span>
                  )}
                </div>
              </div>

            </div>

            <div className="pt-6 mt-6 border-t border-neutral-100 flex justify-end">
              <button 
                onClick={handleSaveFiscal} 
                disabled={isSavingFiscal}
                className="bg-primary-600 hover:bg-primary-700 text-white font-semibold px-6 py-2.5 rounded-lg transition-colors shadow-sm text-sm flex items-center gap-2 disabled:opacity-50"
              >
                {isSavingFiscal ? 'Salvando...' : (
                  <>
                    <Save size={18} />
                    Salvar Dados Fiscais
                  </>
                )}
              </button>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: PREVIEW DA MENSAGEM DE COBRANÇA EM TEMPO REAL */}
        <div className="lg:col-span-1">
          <div className="sticky top-6 bg-slate-900 text-white rounded-2xl shadow-xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 font-bold text-sm text-emerald-400">
                <MessageSquare size={18} />
                <span>Preview da Cobrança</span>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded uppercase tracking-wider">
                Ao Vivo
              </span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Veja exatamente como a mensagem de cobrança via WhatsApp será exibida para o cliente:
            </p>

            {/* Simulação Balão WhatsApp */}
            <div className="bg-emerald-950/60 border border-emerald-500/30 rounded-xl p-4 space-y-3 font-sans text-xs text-emerald-100 shadow-inner leading-relaxed">
              <div className="whitespace-pre-wrap font-mono text-[11px] text-emerald-50 leading-relaxed">
                {previewMessage}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-emerald-800/50 text-[10px] text-emerald-400/80">
                <span>WhatsApp • Mensagem Formatada</span>
                <span>{new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ✓✓</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyPreview}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 border border-slate-700"
            >
              {copiedPreview ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
              {copiedPreview ? 'Texto Copiado!' : 'Copiar Exemplo de Cobrança'}
            </button>

            <div className="bg-slate-800/50 rounded-xl p-3.5 border border-slate-700/60 flex items-start gap-2.5 text-[11px] text-slate-300">
              <Info size={16} className="text-amber-400 shrink-0 mt-0.5" />
              <p className="leading-snug">
                Esta mensagem é gerada automaticamente nas telas de <strong>Financeiro</strong> (botão "Cobrar") e <strong>Conclusão de Instalação</strong>.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
