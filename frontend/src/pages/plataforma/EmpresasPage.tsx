import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiPlataforma } from '../../services/apiPlataforma';
import { useAuthStore, type User } from '../../stores/authStore';
import { CadastrarEmpresaModal } from './CadastrarEmpresaModal';
import { BloquearEmpresaModal } from './BloquearEmpresaModal';
import { AVISO_DE_ERRO, BOTAO_PRINCIPAL, BOTAO_SECUNDARIO, mensagemDoErro } from './estilos';

export interface EmpresaDoPainel {
  id: string;
  nome: string;
  cnpj: string | null;
  status: 'ATIVA' | 'BLOQUEADA';
  motivoDoBloqueio: string | null;
  usuarios: number;
  orcamentos: number;
  ordensDeServico: number;
  ultimoAcesso: string | null;
}

function formatarCnpj(cnpj: string | null): string {
  if (!cnpj) return '—';
  if (cnpj.length !== 14) return cnpj;
  return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}

function formatarAcesso(data: string | null): string {
  if (!data) return 'Nunca';
  return new Date(data).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

const CELULA = 'px-4 py-3 text-sm text-neutral-700 align-top';
const CABECALHO = 'px-4 py-3 text-left text-xs font-semibold text-neutral-500';

export function EmpresasPage() {
  const [empresas, setEmpresas] = useState<EmpresaDoPainel[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [cadastrando, setCadastrando] = useState(false);
  const [bloqueando, setBloqueando] = useState<EmpresaDoPainel | null>(null);
  const [desbloqueando, setDesbloqueando] = useState<string | null>(null);
  const [entrando, setEntrando] = useState<string | null>(null);

  const carregar = useCallback(
    () =>
      apiPlataforma
        .get<EmpresaDoPainel[]>('/empresas')
        .then(({ data }) => {
          setEmpresas(data);
          setErro(null);
        })
        .catch((err) => setErro(mensagemDoErro(err))),
    [],
  );

  useEffect(() => {
    carregar();
  }, [carregar]);

  const desbloquear = async (empresa: EmpresaDoPainel) => {
    setDesbloqueando(empresa.id);
    try {
      await apiPlataforma.post(`/empresas/${empresa.id}/desbloquear`);
      await carregar();
    } catch (err) {
      setErro(mensagemDoErro(err));
    } finally {
      setDesbloqueando(null);
    }
  };

  /** "Entrar para suporte" (seção 7.7): guarda a sessão de suporte e abre o sistema numa aba nova. */
  const entrarParaSuporte = async (empresa: EmpresaDoPainel) => {
    setEntrando(empresa.id);
    try {
      const { data } = await apiPlataforma.post<{ accessToken: string; user: User; expiraEm: string }>(`/empresas/${empresa.id}/suporte`);
      useAuthStore.getState().setAuth({ ...data.user, suporte: true, expiraEm: data.expiraEm }, data.accessToken);
      window.open('/', '_blank');
    } catch (err) {
      setErro(mensagemDoErro(err));
    } finally {
      setEntrando(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-neutral-900">Vidraçarias</h1>
        <button type="button" onClick={() => setCadastrando(true)} className={BOTAO_PRINCIPAL}>
          <Plus size={16} aria-hidden="true" />
          Cadastrar vidraçaria
        </button>
      </div>

      {erro && <div role="alert" className={AVISO_DE_ERRO}>{erro}</div>}

      {empresas === null && !erro && <p className="text-sm text-neutral-500">Carregando...</p>}

      {empresas?.length === 0 && (
        <p className="text-sm text-neutral-600 bg-white border border-neutral-200 rounded-xl p-6">
          Nenhuma vidraçaria cadastrada ainda.
        </p>
      )}

      {empresas && empresas.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
          <table className="min-w-full divide-y divide-neutral-200">
            <thead className="bg-neutral-50">
              <tr>
                <th className={CABECALHO}>Vidraçaria</th>
                <th className={CABECALHO}>CNPJ</th>
                <th className={CABECALHO}>Situação</th>
                <th className={`${CABECALHO} text-right`}>Usuários</th>
                <th className={`${CABECALHO} text-right`}>Orçamentos</th>
                <th className={`${CABECALHO} text-right`}>OS</th>
                <th className={CABECALHO}>Último acesso</th>
                <th className={CABECALHO}><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {empresas.map((empresa) => (
                <tr key={empresa.id}>
                  <td className={`${CELULA} font-medium text-neutral-900`}>{empresa.nome}</td>
                  <td className={`${CELULA} whitespace-nowrap`}>{formatarCnpj(empresa.cnpj)}</td>
                  <td className={CELULA}>
                    {empresa.status === 'ATIVA' ? (
                      <span className="text-green-700 font-medium">Ativa</span>
                    ) : (
                      <>
                        <span className="text-red-700 font-medium">Bloqueada</span>
                        {empresa.motivoDoBloqueio && (
                          <span className="block text-xs text-neutral-500 mt-0.5 max-w-xs">{empresa.motivoDoBloqueio}</span>
                        )}
                      </>
                    )}
                  </td>
                  <td className={`${CELULA} text-right tabular-nums`}>{empresa.usuarios}</td>
                  <td className={`${CELULA} text-right tabular-nums`}>{empresa.orcamentos}</td>
                  <td className={`${CELULA} text-right tabular-nums`}>{empresa.ordensDeServico}</td>
                  <td className={`${CELULA} whitespace-nowrap`}>{formatarAcesso(empresa.ultimoAcesso)}</td>
                  <td className={`${CELULA} text-right`}>
                    {empresa.status === 'ATIVA' ? (
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => entrarParaSuporte(empresa)} disabled={entrando === empresa.id} className={BOTAO_SECUNDARIO}>
                          Entrar para suporte
                        </button>
                        <button type="button" onClick={() => setBloqueando(empresa)} className={BOTAO_SECUNDARIO}>Bloquear</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => desbloquear(empresa)} disabled={desbloqueando === empresa.id} className={BOTAO_SECUNDARIO}>
                        Desbloquear
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {cadastrando && <CadastrarEmpresaModal aoFechar={() => setCadastrando(false)} aoCadastrar={carregar} />}
      {bloqueando && (
        <BloquearEmpresaModal
          empresa={bloqueando}
          aoFechar={() => setBloqueando(null)}
          aoBloquear={() => {
            setBloqueando(null);
            carregar();
          }}
        />
      )}
    </div>
  );
}
