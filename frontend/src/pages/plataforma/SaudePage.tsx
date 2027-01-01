import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiPlataforma } from '../../services/apiPlataforma';
import { AVISO_DE_ERRO, BOTAO_SECUNDARIO, mensagemDoErro } from './estilos';

interface Verificacao {
  status: string;
  response_ms?: number;
  error?: string;
  /** Observação sem alarme (ex.: arquivos no servidor, sem S3). */
  detalhe?: string;
}

interface Saude {
  status: string;
  timestamp: string;
  uptime_seconds: number;
  version: string;
  checks: Record<string, Verificacao>;
}

interface Metricas {
  rpm: number;
  requests_last_5m: number;
  avg_latency_ms: number;
  error_rate_pct: number;
}

/** Nomes dos serviços que o backend confere. O backup fica no db-backup do servidor. */
const SERVICOS: Array<{ chave: string; nome: string }> = [
  { chave: 'database', nome: 'Banco de dados (PostgreSQL)' },
  { chave: 'redis', nome: 'Redis' },
  { chave: 'storage', nome: 'Arquivos (S3)' },
  { chave: 'cache', nome: 'Cache' },
];

const SITUACAO: Record<string, { texto: string; cor: string }> = {
  ok: { texto: 'Funcionando', cor: 'text-green-700 bg-green-50 border-green-200' },
  degraded: { texto: 'Com falhas', cor: 'text-amber-700 bg-amber-50 border-amber-200' },
  down: { texto: 'Fora do ar', cor: 'text-red-700 bg-red-50 border-red-200' },
  error: { texto: 'Com erro', cor: 'text-red-700 bg-red-50 border-red-200' },
};

function Situacao({ status }: { status: string }) {
  const s = SITUACAO[status] ?? SITUACAO.error;
  return <span className={`px-2 py-0.5 rounded-md border text-xs font-semibold ${s.cor}`}>{s.texto}</span>;
}

const CARTAO = 'bg-white border border-neutral-200 rounded-xl p-5';

/** A saúde do sistema, dentro do painel da plataforma (seção 7.5 do desenho). */
export function SaudePage() {
  const [saude, setSaude] = useState<Saude | null>(null);
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const buscar = useCallback(
    () =>
      Promise.all([apiPlataforma.get<Saude>('/saude'), apiPlataforma.get<Metricas>('/saude/metricas')])
        .then(([respostaSaude, respostaMetricas]) => {
          setSaude(respostaSaude.data);
          setMetricas(respostaMetricas.data);
          setErro(null);
        })
        .catch((err) => setErro(mensagemDoErro(err)))
        .finally(() => setCarregando(false)),
    [],
  );

  const carregar = () => {
    setCarregando(true);
    buscar();
  };

  useEffect(() => {
    buscar();
    const intervalo = setInterval(buscar, 30000);
    return () => clearInterval(intervalo);
  }, [buscar]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-neutral-900">Saúde do sistema</h1>
        <button type="button" onClick={carregar} disabled={carregando} className={BOTAO_SECUNDARIO}>
          <RefreshCw size={16} className={carregando ? 'animate-spin' : ''} aria-hidden="true" />
          Atualizar
        </button>
      </div>

      {erro && <div role="alert" className={AVISO_DE_ERRO}>{erro}</div>}

      {saude && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className={CARTAO}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-neutral-900">Sistema</h2>
              <Situacao status={saude.status} />
            </div>
            <dl className="text-sm divide-y divide-neutral-100">
              <div className="flex justify-between py-2"><dt className="text-neutral-500">Versão</dt><dd className="font-mono">{saude.version}</dd></div>
              <div className="flex justify-between py-2">
                <dt className="text-neutral-500">No ar há</dt>
                <dd>{Math.floor(saude.uptime_seconds / 3600)} h {Math.floor((saude.uptime_seconds % 3600) / 60)} min</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-neutral-500">Conferido em</dt>
                <dd>{new Date(saude.timestamp).toLocaleString('pt-BR')}</dd>
              </div>
            </dl>
          </section>

          {metricas && (
            <section className={CARTAO}>
              <h2 className="font-semibold text-neutral-900 mb-4">Últimos 5 minutos</h2>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div><dt className="text-neutral-500">Requisições</dt><dd className="text-xl font-bold tabular-nums">{metricas.requests_last_5m}</dd></div>
                <div><dt className="text-neutral-500">Por minuto</dt><dd className="text-xl font-bold tabular-nums">{metricas.rpm}</dd></div>
                <div><dt className="text-neutral-500">Tempo médio</dt><dd className="text-xl font-bold tabular-nums">{metricas.avg_latency_ms.toFixed(0)} ms</dd></div>
                <div>
                  <dt className="text-neutral-500">Erros</dt>
                  <dd className={`text-xl font-bold tabular-nums ${metricas.error_rate_pct > 5 ? 'text-red-700' : ''}`}>{metricas.error_rate_pct.toFixed(2)}%</dd>
                </div>
              </dl>
            </section>
          )}

          <section className={`${CARTAO} lg:col-span-2`}>
            <h2 className="font-semibold text-neutral-900 mb-4">Serviços</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SERVICOS.filter(({ chave }) => saude.checks[chave]).map(({ chave, nome }) => {
                const verificacao = saude.checks[chave];
                return (
                  <li key={chave} className="border border-neutral-200 rounded-lg p-4">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-neutral-900 text-sm">{nome}</span>
                      <Situacao status={verificacao.status} />
                    </div>
                    {verificacao.response_ms !== undefined && (
                      <p className="text-xs text-neutral-500 mt-2">Resposta em {verificacao.response_ms} ms</p>
                    )}
                    {verificacao.detalhe && <p className="text-xs text-neutral-500 mt-2">{verificacao.detalhe}</p>}
                    {verificacao.error && <p className="text-xs text-red-700 mt-2">{verificacao.error}</p>}
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-neutral-500 mt-4">
              O backup do banco roda todo dia às 02:00 no servidor (serviço db-backup) e guarda 14 dias.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
