import { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { SITE } from '../../config/site';

const ease = [0.16, 1, 0.3, 1] as const;

export function HeroSection() {
  const reduced = useReducedMotion();
  const revealEnabled = !reduced;
  const frameRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ['start end', 'start center'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [0, -48]);
  const parallaxY = useSpring(rawY, { stiffness: 60, damping: 20 });

  return (
    <section className="bg-paper border-b border-ink/10">
      <div className="max-w-6xl mx-auto px-6 sm:px-8 pt-28 sm:pt-36">
        <motion.p
          initial={revealEnabled ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          className="microlabel text-graphite mb-6"
        >
          Vidro arquitetônico sob medida
        </motion.p>

        <motion.h1
          initial={revealEnabled ? { opacity: 0, y: 24 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease }}
          className="editorial-title text-4xl sm:text-6xl lg:text-7xl text-ink max-w-4xl"
        >
          Vidro arquitetônico sob medida para projetos residenciais e comerciais
          de alto padrão.
        </motion.h1>

        <motion.p
          initial={revealEnabled ? { opacity: 0, y: 16 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.15, ease }}
          className="mt-6 text-ink/60 max-w-xl leading-relaxed"
        >
          Fachadas, esquadrias de alumínio e box de vidro sob medida — do
          projeto técnico até a instalação. Atendimento a arquitetos,
          construtoras e obras em Salvador e Região Metropolitana.
        </motion.p>

        <motion.div
          initial={revealEnabled ? { opacity: 0, y: 16 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25, ease }}
          className="mt-9"
        >
          <a
            href={SITE.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-3 px-7 py-4 bg-ink text-paper text-sm font-semibold rounded-full hover:bg-graphite transition-colors duration-300"
          >
            Enviar projeto para orçamento
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </a>
        </motion.div>
      </div>

      <div ref={frameRef} className="max-w-6xl mx-auto px-6 sm:px-8 pt-14 sm:pt-16 pb-16 sm:pb-20">
        <div className="relative overflow-hidden rounded-lg aspect-[3/2]">
          <motion.img
            src="/portfolio/hero-comercial.jpg"
            alt="Fachada comercial de vidro instalada pela KM Vidraçaria"
            style={reduced ? undefined : { y: parallaxY }}
            className="block w-full h-[130%] object-cover"
          />
        </div>
      </div>
    </section>
  );
}