import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';

function horaDe(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Faixa no topo durante o acesso de suporte da plataforma (seção 7.7 do desenho).
 * "Sair do suporte" fecha o acesso e volta para o painel sem chamar /auth/logout,
 * que apagaria o cookie de uma sessão normal do mesmo navegador.
 */
export function FaixaDeSuporte() {
  const user = useAuthStore((s) => s.user);
  const encerrarSuporte = useAuthStore((s) => s.encerrarSuporte);
  const navigate = useNavigate();
  const [saindo, setSaindo] = useState(false);

  if (!user?.suporte) return null;

  const sair = async () => {
    setSaindo(true);
    try {
      await api.post('/suporte/sair');
    } catch {
      // O acesso vence sozinho em 1 hora; sair não depende desta chamada.
    }
    encerrarSuporte();
    navigate('/plataforma');
  };

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 bg-amber-100 border-b border-amber-300 px-4 lg:px-6 py-2 text-sm text-amber-950">
      <p className="flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="font-semibold">Suporte da plataforma acessando</span>
        {user.expiraEm && <span>{`até ${horaDe(user.expiraEm)}`}</span>}
      </p>
      <button
        type="button"
        onClick={sair}
        disabled={saindo}
        className="rounded-md border border-amber-400 bg-white px-3 py-1 font-medium hover:bg-amber-50 disabled:opacity-60"
      >
        Sair do suporte
      </button>
    </div>
  );
}
