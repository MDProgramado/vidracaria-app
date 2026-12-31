import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';
import { apiPlataforma } from '../../services/apiPlataforma';
import { usePlataformaStore } from '../../stores/plataformaStore';
import { AVISO_DE_ERRO, BOTAO_PRINCIPAL, CAMPO, ROTULO, mensagemDoErro } from './estilos';

export function LoginPlataformaPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const navigate = useNavigate();
  const entrar = usePlataformaStore((state) => state.entrar);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const { data } = await apiPlataforma.post('/login', { email, password });
      entrar(data.token, data.admin);
      navigate('/plataforma', { replace: true });
    } catch (err) {
      setErro(mensagemDoErro(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-100 flex flex-col justify-center py-12 px-4">
      <div className="mx-auto w-full max-w-sm">
        <div className="flex justify-center mb-5">
          <ShieldCheck className="text-primary-600" size={32} aria-hidden="true" />
        </div>
        <h1 className="text-center text-2xl font-bold text-neutral-900">Painel da plataforma</h1>
        <form className="mt-8 bg-white p-6 border border-neutral-200 rounded-xl space-y-5" onSubmit={enviar}>
          {erro && <div role="alert" className={AVISO_DE_ERRO}>{erro}</div>}
          <div>
            <label htmlFor="plataforma-email" className={ROTULO}>E-mail</label>
            <input id="plataforma-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={CAMPO} />
          </div>
          <div>
            <label htmlFor="plataforma-senha" className={ROTULO}>Senha</label>
            <input id="plataforma-senha" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={CAMPO} />
          </div>
          <button type="submit" disabled={enviando} className={`${BOTAO_PRINCIPAL} w-full`}>
            {enviando && <Loader2 className="animate-spin h-4 w-4" />}
            Entrar
          </button>
        </form>
      </div>
    </div>
  );
}
