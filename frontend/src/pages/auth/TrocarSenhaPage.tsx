import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Loader2, AlertCircle, KeyRound } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

const CLASSE_DO_CAMPO =
  'block w-full pl-10 pr-3 py-2.5 border border-neutral-300 rounded-lg text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm transition-all duration-200 min-h-[44px]';

interface CampoDeSenhaProps {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
  autoComplete: string;
}

function CampoDeSenha({ id, rotulo, valor, aoMudar, autoComplete }: CampoDeSenhaProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-700 mb-1.5">
        {rotulo}
      </label>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Lock className="h-5 w-5 text-neutral-400" />
        </div>
        <input
          id={id}
          type="password"
          autoComplete={autoComplete}
          required
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          className={CLASSE_DO_CAMPO}
        />
      </div>
    </div>
  );
}

/** Primeiro acesso com a senha temporária: o usuário escolhe a própria senha (etapa 5). */
export function TrocarSenhaPage() {
  const [senhaAtual, setSenhaAtual] = useState('');
  const [senhaNova, setSenhaNova] = useState('');
  const [senhaRepetida, setSenhaRepetida] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (senhaNova !== senhaRepetida) {
      setErro('As senhas não são iguais');
      return;
    }
    setEnviando(true);
    try {
      const { data } = await api.post('/auth/trocar-senha', { senhaAtual, senhaNova });
      setAuth(data.user, data.accessToken);
      navigate('/', { replace: true });
    } catch (err) {
      const resposta = (err as { response?: { data?: { error?: string } } }).response;
      setErro(resposta?.data?.error ?? 'Erro ao conectar com o servidor.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center mb-6">
          <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center">
            <KeyRound className="text-primary-600" size={28} />
          </div>
        </div>
        <h2 className="text-center text-2xl font-bold text-neutral-900 tracking-tight">Escolha sua senha</h2>
        <p className="mt-2 text-center text-sm text-neutral-500">
          Você entrou com uma senha temporária. Troque por uma senha sua para continuar.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-5 shadow-sm border border-neutral-200 rounded-2xl sm:rounded-xl sm:px-10">
          {erro && (
            <div role="alert" className="mb-6 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg flex items-start gap-3">
              <AlertCircle size={20} className="shrink-0 mt-0.5" />
              <span className="text-sm font-medium">{erro}</span>
            </div>
          )}

          <form className="space-y-5" onSubmit={enviar}>
            <CampoDeSenha id="senha-atual" rotulo="Senha atual" valor={senhaAtual} aoMudar={setSenhaAtual} autoComplete="current-password" />
            <CampoDeSenha id="senha-nova" rotulo="Nova senha" valor={senhaNova} aoMudar={setSenhaNova} autoComplete="new-password" />
            <CampoDeSenha id="senha-repetida" rotulo="Repita a nova senha" valor={senhaRepetida} aoMudar={setSenhaRepetida} autoComplete="new-password" />
            <p className="text-xs text-neutral-500">Use de 8 a 72 caracteres.</p>

            <div className="pt-2">
              <button
                type="submit"
                disabled={enviando}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 transition-all duration-200 min-h-[44px]"
              >
                {enviando && <Loader2 className="animate-spin h-4 w-4" />}
                Trocar senha
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
