import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiPlataforma } from '../../services/apiPlataforma';
import { Modal } from './Modal';
import { AVISO_DE_ERRO, BOTAO_PRINCIPAL, BOTAO_SECUNDARIO, CAMPO, ROTULO, mensagemDoErro } from './estilos';

interface Resultado {
  email: string;
  senhaTemporaria: string;
}

interface Props {
  aoFechar: () => void;
  aoCadastrar: () => void;
}

/**
 * Cadastro de vidraçaria. A senha temporária só existe no estado deste modal:
 * fechar desmonta o modal, e a senha some (aparece uma vez só).
 */
export function CadastrarEmpresaModal({ aoFechar, aoCadastrar }: Props) {
  const [nome, setNome] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [nomeDoDono, setNomeDoDono] = useState('');
  const [emailDoDono, setEmailDoDono] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [copiado, setCopiado] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    const soDigitos = cnpj.replace(/\D/g, '');
    try {
      const { data } = await apiPlataforma.post('/empresas', {
        nome,
        ...(soDigitos ? { cnpj: soDigitos } : {}),
        dono: { nome: nomeDoDono, email: emailDoDono },
      });
      setResultado(data.admin);
      aoCadastrar();
    } catch (err) {
      setErro(mensagemDoErro(err));
    } finally {
      setEnviando(false);
    }
  };

  const copiar = async () => {
    if (!resultado) return;
    await navigator.clipboard?.writeText(`E-mail: ${resultado.email}\nSenha temporária: ${resultado.senhaTemporaria}`);
    setCopiado(true);
  };

  // A senha não aparece de novo: fechar esta tela pede confirmação.
  const fecharResultado = () => {
    if (window.confirm('Já copiou a senha? Ela não aparece de novo.')) aoFechar();
  };

  if (resultado) {
    return (
      <Modal titulo="Cadastrar vidraçaria" aoFechar={fecharResultado} fecharComEsc={false}>
        <p className="text-sm text-neutral-700">Vidraçaria cadastrada. Passe estes dados ao dono. A senha aparece só agora.</p>
        <dl className="mt-4 space-y-3 bg-neutral-50 border border-neutral-200 rounded-lg p-4">
          <div>
            <dt className="text-xs text-neutral-500">E-mail</dt>
            <dd className="text-sm font-medium text-neutral-900 break-all">{resultado.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500">Senha temporária</dt>
            <dd className="text-sm font-mono font-medium text-neutral-900 break-all">{resultado.senhaTemporaria}</dd>
          </div>
        </dl>
        <div className="mt-5 flex items-center gap-3">
          <button type="button" onClick={copiar} className={BOTAO_PRINCIPAL}>Copiar</button>
          {copiado && <span className="text-sm text-neutral-600" role="status">Copiado.</span>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal titulo="Cadastrar vidraçaria" aoFechar={aoFechar}>
      <form className="space-y-4" onSubmit={enviar}>
        {erro && <div role="alert" className={AVISO_DE_ERRO}>{erro}</div>}
        <div>
          <label htmlFor="cadastro-nome" className={ROTULO}>Nome da vidraçaria</label>
          <input id="cadastro-nome" required value={nome} onChange={(e) => setNome(e.target.value)} className={CAMPO} />
        </div>
        <div>
          <label htmlFor="cadastro-cnpj" className={ROTULO}>CNPJ (opcional)</label>
          <input id="cadastro-cnpj" inputMode="numeric" value={cnpj} onChange={(e) => setCnpj(e.target.value)} className={CAMPO} />
        </div>
        <div>
          <label htmlFor="cadastro-dono" className={ROTULO}>Nome do dono</label>
          <input id="cadastro-dono" required value={nomeDoDono} onChange={(e) => setNomeDoDono(e.target.value)} className={CAMPO} />
        </div>
        <div>
          <label htmlFor="cadastro-email" className={ROTULO}>E-mail do dono</label>
          <input id="cadastro-email" type="email" required value={emailDoDono} onChange={(e) => setEmailDoDono(e.target.value)} className={CAMPO} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={aoFechar} className={BOTAO_SECUNDARIO}>Cancelar</button>
          <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
            {enviando && <Loader2 className="animate-spin h-4 w-4" />}
            Cadastrar
          </button>
        </div>
      </form>
    </Modal>
  );
}
