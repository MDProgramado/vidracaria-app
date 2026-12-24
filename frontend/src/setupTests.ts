import '@testing-library/jest-dom';

// O jsdom não tem matchMedia, e o GSAP (ScrollTrigger) usa já no import.
// Padrão: nenhuma media query casa. Testes que precisam de outro valor trocam.
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
