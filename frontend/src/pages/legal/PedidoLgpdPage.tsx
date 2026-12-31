import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { SeoHead } from '../../components/shared/SeoHead';

type Estado = 'carregando' | 'naoAchou' | 'formulario' | 'enviado';

const campo =
  'w-full bg-white border border-neutral-300 text-neutral-900 text-sm rounded-lg p-2.5 focus:ring-2 focus:ring-primary-500 focus:border-primary-500';

/**
 * Página pública do pedido de exclusão de dados (LGPD), por vidraçaria
 * (etapa 4). O link é /privacidade/<id da empresa>, e o pedido vai só para ela.
 */
export function PedidoLgpdPage() {
  const { companyId = '' } = useParams();
  const [estado, setEstado] = useState<Estado>('carregando');
  const [empresa, setEmpresa] = useState('');
  const [form, setForm] = useState({ nome: '', telefone: '', email: '', mensagem: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    setEstado('carregando');
    api
      .get(`/gdpr/empresas/${encodeURIComponent(companyId)}`)
      .then((res) => {
        if (!ativo) return;
        setEmpresa(res.data.nome);
        setEstado('formulario');
      })
      .catch(() => {
        if (ativo) setEstado('naoAchou');
      });
    return () => {
      ativo = false;
    };
  }, [companyId]);

  const mudar = (chave: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [chave]: e.target.value }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    if (!form.telefone.trim() && !form.email.trim()) {
      setErro('Informe um telefone ou um e-mail para a vidraçaria falar com você.');
      return;
    }
    const corpo: Record<string, string> = { nome: form.nome.trim() };
    if (form.telefone.trim()) corpo.telefone = form.telefone.trim();
    if (form.email.trim()) corpo.email = form.email.trim();
    if (form.mensagem.trim()) corpo.mensagem = form.mensagem.trim();
    try {
      setEnviando(true);
      await api.post(`/gdpr/empresas/${encodeURIComponent(companyId)}/pedidos`, corpo);
      setEstado('enviado');
    } catch (err: any) {
      setErro(err?.response?.data?.error || 'Não foi possível enviar o pedido. Tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex items-start sm:items-center justify-center px-4 py-10">
      <SeoHead title="Pedido de exclusão de dados" />
      <main className="w-full max-w-lg bg-white border border-neutral-200 rounded-2xl shadow-sm p-6 sm:p-8">
        {estado === 'carregando' && (
          <div className="h-40 flex items-center justify-center" aria-live="polite">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500" />
          </div>
        )}

        {estado === 'naoAchou' && (
          <div className="text-center space-y-2" role="alert">
            <h1 className="text-xl font-bold text-neutral-900">Vidraçaria não encontrada</h1>
            <p className="text-sm text-neutral-600">Confira o link que a vidraçaria enviou para você.</p>
          </div>
        )}

        {estado === 'enviado' && (
          <div className="text-center space-y-3" role="status">
            <ShieldCheck className="mx-auto text-emerald-600" size={40} />
            <p className="text-base font-semibold text-neutral-900">Pedido enviado. A vidraçaria vai entrar em contato.</p>
          </div>
        )}

        {estado === 'formulario' && (
          <form onSubmit={enviar} className="space-y-4" noValidate>
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-neutral-900">Pedir a exclusão dos meus dados — {empresa}</h1>
              <p className="text-sm text-neutral-600">
                Pela LGPD, você pode pedir que a vidraçaria apague ou anonimize os seus dados. Deixe um contato para ela
                confirmar quem é você.
              </p>
            </div>

            <div>
              <label htmlFor="lgpd-nome" className="block text-sm font-medium text-neutral-700 mb-1">Seu nome</label>
              <input id="lgpd-nome" required maxLength={120} value={form.nome} onChange={mudar('nome')} className={campo} autoComplete="name" />
            </div>
            <div>
              <label htmlFor="lgpd-telefone" className="block text-sm font-medium text-neutral-700 mb-1">Telefone</label>
              <input id="lgpd-telefone" type="tel" maxLength={30} value={form.telefone} onChange={mudar('telefone')} className={campo} autoComplete="tel" />
            </div>
            <div>
              <label htmlFor="lgpd-email" className="block text-sm font-medium text-neutral-700 mb-1">E-mail</label>
              <input id="lgpd-email" type="email" maxLength={255} value={form.email} onChange={mudar('email')} className={campo} autoComplete="email" />
            </div>
            <div>
              <label htmlFor="lgpd-mensagem" className="block text-sm font-medium text-neutral-700 mb-1">Mensagem (opcional)</label>
              <textarea id="lgpd-mensagem" rows={3} maxLength={1000} value={form.mensagem} onChange={mudar('mensagem')} className={campo} />
            </div>

            {erro && (
              <p className="text-sm text-red-700" role="alert">
                {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={enviando || !form.nome.trim()}
              className="w-full py-3 px-4 bg-primary-600 text-white font-medium rounded-xl hover:bg-primary-700 text-sm disabled:opacity-50 min-h-[44px]"
            >
              {enviando ? 'Enviando...' : 'Enviar pedido'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
