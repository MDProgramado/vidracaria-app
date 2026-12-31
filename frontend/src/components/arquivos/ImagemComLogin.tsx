import { useEffect, useState } from 'react';
import { buscarArquivo, ehArquivoComLogin } from '../../services/arquivoService';

interface Props {
  src: string | null | undefined;
  alt: string;
  className?: string;
}

/**
 * Mostra uma imagem do backend, que só abre com login (etapa 4). Um <img>
 * comum não leva o token, então a imagem é buscada pela API e mostrada como
 * blob:. Outras URLs (blob:, data:, http) passam direto.
 */
export function ImagemComLogin({ src, alt, className }: Props) {
  const comLogin = ehArquivoComLogin(src);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    if (!comLogin || !src) return;
    let ativo = true;
    let criada: string | null = null;
    setFalhou(false);
    setBlobUrl(null);
    buscarArquivo(src)
      .then((blob) => {
        criada = URL.createObjectURL(blob);
        if (ativo) setBlobUrl(criada);
        else URL.revokeObjectURL(criada);
      })
      .catch(() => {
        if (ativo) setFalhou(true);
      });
    return () => {
      ativo = false;
      if (criada) URL.revokeObjectURL(criada);
    };
  }, [src, comLogin]);

  if (!src) return null;
  if (!comLogin) return <img src={src} alt={alt} className={className} />;
  if (falhou) {
    return (
      <div className={`${className ?? ''} flex items-center justify-center bg-neutral-100 text-neutral-500 text-xs p-2 text-center`}>
        {alt}
      </div>
    );
  }
  if (!blobUrl) return <div className={`${className ?? ''} bg-neutral-100 animate-pulse`} aria-hidden="true" />;
  return <img src={blobUrl} alt={alt} className={className} />;
}
