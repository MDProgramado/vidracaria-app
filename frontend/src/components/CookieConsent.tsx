import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Cookie } from 'lucide-react';

const STORAGE_KEY = 'cookie-consent';

export function CookieConsent() {
  const [consent, setConsent] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const handleChoice = (choice: 'accepted' | 'rejected') => {
    try {
      localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      // localStorage indisponível - ignora silenciosamente
    }
    setConsent(choice);
  };

  if (consent !== null) return null;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, delay: 1 }}
      className="fixed bottom-0 inset-x-0 z-50"
    >
      <div className="bg-white border-t border-neutral-200 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
              <Cookie size={18} className="text-amber-600" />
            </div>
            <p className="text-sm text-neutral-600 leading-relaxed">
              Usamos cookies para melhorar sua experiência. Saiba mais na nossa{' '}
              <Link
                to="/privacy"
                className="text-primary-600 hover:text-primary-700 font-medium underline"
              >
                Política de Privacidade
              </Link>
              .
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => handleChoice('rejected')}
              className="px-4 py-2.5 text-sm font-medium text-neutral-600 hover:text-neutral-900 border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors min-h-[44px]"
            >
              Recusar
            </button>
            <button
              onClick={() => handleChoice('accepted')}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors min-h-[44px]"
            >
              Aceitar
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}