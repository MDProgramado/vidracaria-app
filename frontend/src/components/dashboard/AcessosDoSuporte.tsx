import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';

type Acesso = { id: string; inicio: string; fim: string | null; emAndamento: boolean };

function dataEHora(iso: string): string {
  const d = new Date(iso);
  const data = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${data} ${hora(iso)}`;
}

function hora(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function descrever(acesso: Acesso): string {
  if (acesso.fim === null) return `${dataEHora(acesso.inicio)}, em andamento`;
  return `${dataEHora(acesso.inicio)} até ${hora(acesso.fim)}`;
}

/** Aviso do painel inicial: os acessos do suporte da plataforma nos últimos 30 dias (seção 7.7). */
export function AcessosDoSuporte() {
  const [acessos, setAcessos] = useState<Acesso[]>([]);

  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      try {
        const { data } = await api.get<Acesso[]>('/suporte/acessos');
        if (ativo) setAcessos(data);
      } catch {
        // Sem o aviso, o painel segue normal.
      }
    };
    carregar();
    return () => {
      ativo = false;
    };
  }, []);

  if (acessos.length === 0) return null;

  return (
    <section className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <h2 className="flex items-center gap-2 font-semibold">
        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
        Acessos do suporte da plataforma nos últimos 30 dias
      </h2>
      <ul className="mt-2 space-y-1">
        {acessos.map((acesso) => (
          <li key={acesso.id}>{descrever(acesso)}</li>
        ))}
      </ul>
    </section>
  );
}
