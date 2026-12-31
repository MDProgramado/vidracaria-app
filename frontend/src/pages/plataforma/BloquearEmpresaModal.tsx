import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiPlataforma } from '../../services/apiPlataforma';
import { Modal } from './Modal';
import { AVISO_DE_ERRO, BOTAO_PRINCIPAL, BOTAO_SECUNDARIO, CAMPO, ROTULO, mensagemDoErro } from './estilos';

interface Props {
  empresa: { id: string; nome: string };
  aoFechar: () => void;
  aoBloquear: () => void;
}

/** O backend pede de 3 a 500 caracteres; aqui o aviso aparece antes de enviar. */
const MINIMO_DO_MOTIVO = 3;

export function BloquearEmpresaModal({ empresa, aoFechar, aoBloquear }: Props) {
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    if (motivo.trim().length < MINIMO_DO_MOTIVO) {
      setErro('Escreva o motivo do bloqueio.');
      return;
    }
    setEnviando(true);
    try {
      await apiPlataforma.post(`/empresas/${empresa.id}/bloquear`, { motivo: motivo.trim() });
      aoBloquear();
    } catch (err) {
      setErro(mensagemDoErro(err));
      setEnviando(false);
    }
  };

  return (
    <Modal titulo={`Bloquear ${empresa.nome}`} aoFechar={aoFechar}>
      <p className="text-sm text-neutral-600 mb-4">
        Quem está logado perde o acesso na próxima ação. Os dados continuam guardados.
      </p>
      <form className="space-y-4" onSubmit={enviar} noValidate>
        {erro && <div role="alert" className={AVISO_DE_ERRO}>{erro}</div>}
        <div>
          <label htmlFor="bloqueio-motivo" className={ROTULO}>Motivo</label>
          <textarea id="bloqueio-motivo" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={CAMPO} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={aoFechar} className={BOTAO_SECUNDARIO}>Cancelar</button>
          <button type="submit" disabled={enviando} className={BOTAO_PRINCIPAL}>
            {enviando && <Loader2 className="animate-spin h-4 w-4" />}
            Bloquear
          </button>
        </div>
      </form>
    </Modal>
  );
}
