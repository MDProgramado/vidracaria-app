import { useState } from 'react';

export type MotionMode = 'completo' | 'reduzido';

/**
 * 'reduzido' quando o aparelho pede menos movimento ou não tem WebGL: a página
 * mostra o mesmo conteúdo, parado e sem 3D.
 */
export function detectMotionMode(): MotionMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'reduzido';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'reduzido';
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return 'reduzido';
  } catch {
    return 'reduzido';
  }
  return 'completo';
}

export function useMotionMode(): MotionMode {
  const [mode] = useState(detectMotionMode);
  return mode;
}
