import { Link } from 'react-router-dom';
import { DemoButton } from './DemoButton';

export function LandingNavbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-vidro-noite/85 text-paper backdrop-blur-md">
      <nav aria-label="Principal" className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="font-serif text-2xl tracking-[-0.01em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-aresta">
          HefoClass
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <a
            href="#como-funciona"
            className="hidden px-2 py-2 text-sm text-paper/75 transition-colors duration-150 hover:text-paper md:inline"
          >
            Como funciona
          </a>
          <Link
            to="/login"
            className="px-3 py-2 text-sm text-paper/75 transition-colors duration-150 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-aresta"
          >
            Entrar
          </Link>
          <DemoButton variant="claro" size="compacto">
            Demonstração
          </DemoButton>
        </div>
      </nav>
    </header>
  );
}
