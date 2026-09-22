import { Link } from 'react-router-dom';
import { SITE } from '../../config/site';

const NAVIGATION_LINKS = [
  { label: 'Serviços', href: '/servicos' },
  { label: 'Portfólio', href: '#portfolio' },
  { label: 'Processo', href: '#processo' },
  { label: 'Orçamento', href: '#contato' },
];

const ACCOUNT_LINKS = [
  { label: 'Acesso ao Sistema', href: '/login' },
  { label: 'Política de Privacidade', href: '/privacy' },
  { label: 'Termos de Uso', href: '/terms' },
];

export function LandingFooter() {
  return (
    <footer className="bg-paper text-ink border-t border-ink/10">
      <div className="max-w-6xl mx-auto px-6 sm:px-8 py-14">
        <div className="flex flex-wrap justify-between gap-10 mb-10">
          <div>
            <h4 className="microlabel text-graphite mb-3">KM Vidraçaria</h4>
            <p className="text-sm">Vidro arquitetônico sob medida</p>
            <p className="text-sm text-ink/60 mt-1">
              {SITE.city}/{SITE.state} e região metropolitana
            </p>
          </div>

          <div>
            <h4 className="microlabel text-graphite mb-3">Contato</h4>
            <p className="text-sm mb-2">Cleiton</p>
            <a
              href={SITE.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="link-underline text-sm block w-fit mb-1 text-ink hover:opacity-70 transition-opacity"
            >
              {SITE.phoneDisplay}
            </a>
            <a
              href={SITE.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="link-underline text-sm block w-fit text-ink hover:opacity-70 transition-opacity"
            >
              Instagram
            </a>
          </div>

          <div>
            <h4 className="microlabel text-graphite mb-3">Navegação</h4>
            <ul className="space-y-1.5">
              {NAVIGATION_LINKS.map((link) => (
                <li key={link.href}>
                  {link.href.startsWith('/') ? (
                    <Link
                      to={link.href}
                      className="link-underline text-sm text-ink hover:opacity-70 transition-opacity"
                    >
                      {link.label}
                    </Link>
                  ) : (
                    <a
                      href={link.href}
                      className="link-underline text-sm text-ink hover:opacity-70 transition-opacity"
                    >
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="microlabel text-graphite mb-3">Legal</h4>
            <ul className="space-y-1.5">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="link-underline text-sm text-ink hover:opacity-70 transition-opacity"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-ink/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-graphite">
            © {new Date().getFullYear()} KM Vidraçaria
          </p>
          <p className="text-xs text-graphite">
            Vidro arquitetônico sob medida
          </p>
          <p className="text-xs text-graphite">
            Orçamento rápido: {SITE.phoneDisplay}
          </p>
        </div>
      </div>
    </footer>
  );
}