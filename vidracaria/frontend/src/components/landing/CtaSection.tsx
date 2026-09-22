import { motion, useReducedMotion } from 'framer-motion';
import { SITE } from '../../config/site';

const ease = [0.16, 1, 0.3, 1] as const;

export function CtaSection() {
  const reduced = useReducedMotion();
  const revealEnabled = !reduced;

  return (
    <section id="contato" className="bg-ink text-paper py-20 sm:py-28">
      <div className="max-w-6xl mx-auto px-6 sm:px-8">
        <motion.div
          initial={revealEnabled ? { opacity: 0, y: 14 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease }}
        >
          <p className="microlabel text-paper/60 mb-5">Orçamento</p>
          <h2 className="editorial-title text-3xl sm:text-5xl text-paper max-w-2xl">
            Envie seu projeto para orçamento
          </h2>
          <p className="mt-5 text-paper/70 max-w-xl leading-relaxed">
            Retornamos com uma avaliação técnica do que você precisa — com
            medição no local e prazo definido.
          </p>
          <div className="mt-9">
            <a
              href={SITE.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-3 px-7 py-4 bg-paper text-ink text-sm font-semibold rounded-full hover:bg-paper/80 transition-colors duration-300"
            >
              Solicitar orçamento — {SITE.phoneDisplay}
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}