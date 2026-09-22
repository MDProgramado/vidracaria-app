import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { SITE } from '../../config/site';

const NAV_LINKS = [
  { label: 'Serviços', href: '/servicos' },
  { label: 'Portfólio', href: '#portfolio' },
  { label: 'Processo', href: '#processo' },
  { label: 'Especificações', href: '#tecnico' },
];

function LogoMark() {
  return (
    <svg
      viewBox="0 0 32 44"
      width="22"
      height="30"
      aria-hidden="true"
      className="text-ink shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="42"
        rx="1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <line
        x1="1"
        y1="22"
        x2="31"
        y2="22"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.55"
      />
    </svg>
  );
}

function renderNavLink(link: { label: string; href: string }, onClick?: () => void) {
  if (link.href.startsWith('/')) {
    return (
      <Link
        key={link.href}
        to={link.href}
        onClick={onClick}
        className="text-sm text-ink/70 hover:text-ink transition-colors"
      >
        {link.label}
      </Link>
    );
  }
  return (
    <a
      key={link.href}
      href={link.href}
      onClick={onClick}
      className="text-sm text-ink/70 hover:text-ink transition-colors"
    >
      {link.label}
    </a>
  );
}

export function LandingNavbar() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <nav className="fixed top-0 inset-x-0 z-50 bg-paper/70 backdrop-blur-xl border-b border-ink/10 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_42%,rgba(255,255,255,0.4)_50%,transparent_58%)]"
      />
      <div className="relative z-10 max-w-6xl mx-auto px-6 sm:px-8">
        <div className="flex items-center justify-between h-20">
          <Link to="/" className="flex items-center gap-3 text-ink">
            <LogoMark />
            <span className="flex flex-col leading-none">
              <span className="editorial-title font-semibold text-2xl">KM</span>
              <span className="text-[10px] tracking-[0.14em] uppercase text-graphite mt-0.5">
                Vidraçaria
              </span>
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map((link) => renderNavLink(link))}
            <Link
              to="/login"
              className="text-sm text-ink/70 hover:text-ink transition-colors"
            >
              Acessar Sistema
            </Link>
            <a
              href={SITE.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 text-sm font-semibold rounded-full bg-ink text-paper hover:bg-graphite transition-colors duration-300"
            >
              Solicitar orçamento
            </a>
          </div>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="md:hidden p-2 text-ink min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Menu"
          >
            {isOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden overflow-hidden border-b border-ink/10 bg-paper"
          >
            <div className="px-6 py-5 space-y-2">
              {NAV_LINKS.map((link) =>
                renderNavLink(link, () => setIsOpen(false))
              )}
              <Link
                to="/login"
                onClick={() => setIsOpen(false)}
                className="block px-3 py-2.5 text-sm text-ink/70 hover:text-ink hover:bg-ink/5 rounded-lg transition-colors"
              >
                Acessar Sistema
              </Link>
              <a
                href={SITE.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsOpen(false)}
                className="block px-3 py-2.5 text-sm font-semibold text-center rounded-full bg-ink text-paper hover:bg-graphite transition-colors"
              >
                Solicitar orçamento
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}