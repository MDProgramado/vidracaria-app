import type { ReactNode } from 'react';
import { SITE } from '../../config/site';

interface DemoButtonProps {
  /** 'claro' para fundo escuro, 'escuro' para fundo claro. */
  variant?: 'claro' | 'escuro';
  size?: 'normal' | 'compacto';
  children?: ReactNode;
}

const VARIANTES = {
  claro: 'bg-aresta text-ink hover:bg-paper focus-visible:outline-aresta',
  escuro: 'bg-ink text-paper hover:bg-vidro-noite focus-visible:outline-ink',
};

const TAMANHOS = {
  normal: 'px-6 py-3.5 text-base',
  compacto: 'px-4 py-2 text-sm',
};

export function DemoButton({ variant = 'claro', size = 'normal', children = 'Quero uma demonstração' }: DemoButtonProps) {
  return (
    <a
      href={SITE.whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center rounded-full font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 ${VARIANTES[variant]} ${TAMANHOS[size]}`}
    >
      {children}
    </a>
  );
}
