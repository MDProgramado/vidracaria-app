import { Link } from 'react-router-dom';
import { SITE } from '../../config/site';

export function LandingFooter() {
  return (
    <footer className="border-t border-paper/10 bg-vidro-noite text-paper/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} {SITE.name}
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <a href={SITE.whatsappUrl} target="_blank" rel="noopener noreferrer" className="hover:text-paper">
            WhatsApp {SITE.phoneDisplay}
          </a>
          <Link to="/privacy" className="hover:text-paper">
            Privacidade
          </Link>
          <Link to="/terms" className="hover:text-paper">
            Termos de uso
          </Link>
        </div>
      </div>
    </footer>
  );
}
