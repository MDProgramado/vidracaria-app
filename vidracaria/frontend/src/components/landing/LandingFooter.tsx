import { Link } from 'react-router-dom';
import { Frame } from 'lucide-react';
import { SITE } from '../../config/site';

const PRODUCT_LINKS = [
  { label: 'Serviços', href: '#features' },
  { label: 'Depoimentos', href: '#testimonials' },
  { label: 'Acesso ao Sistema', href: '/login' },
];

const LEGAL_LINKS = [
  { label: 'Política de Privacidade', href: '/privacy' },
  { label: 'Termos de Uso', href: '/terms' },
];

export function LandingFooter() {
  return (
    <footer className="bg-neutral-900 text-neutral-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2 text-white font-bold text-lg mb-4">
              <Frame size={20} className="text-primary-400" />
              KM Vidraçaria
            </Link>
            <p className="text-sm leading-relaxed max-w-sm">
              Box de banheiro, espelhos sob medida, envidraçamento de sacadas, janelas,
              portas, guarda-corpo e fachadas. Medição no local e instalação profissional
              com garantia de 90 dias.
            </p>
            <div className="mt-5 space-y-2 text-sm">
              <a
                href={SITE.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-neutral-400 hover:text-white transition-colors"
              >
                WhatsApp: {SITE.phoneDisplay}
              </a>
              <a href={SITE.url} className="block text-neutral-400 hover:text-white transition-colors">
                kmvidraçaria.com.br
              </a>
              <a
                href={SITE.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-neutral-400 hover:text-white transition-colors"
              >
                @{SITE.instagram}
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-4 uppercase tracking-wider">
              Produto
            </h3>
            <ul className="space-y-3">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.href}>
                  {link.href.startsWith('/') ? (
                    <Link to={link.href} className="text-sm hover:text-white transition-colors">
                      {link.label}
                    </Link>
                  ) : (
                    <a href={link.href} className="text-sm hover:text-white transition-colors">
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-white font-semibold text-sm mb-4 uppercase tracking-wider">
              Legal
            </h3>
            <ul className="space-y-3">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <Link to={link.href} className="text-sm hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs">
            &copy; {new Date().getFullYear()} KM Vidraçaria. Todos os direitos reservados.
          </p>
          <p className="text-xs">
            Orçamento rápido pelo WhatsApp: {SITE.phoneDisplay}.
          </p>
        </div>
      </div>
    </footer>
  );
}
