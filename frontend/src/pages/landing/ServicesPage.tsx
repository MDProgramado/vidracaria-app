import { motion } from 'framer-motion';
import { SeoHead } from '../../components/shared/SeoHead';
import { SITE } from '../../config/site';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { CookieConsent } from '../../components/CookieConsent';

const ease = [0.22, 0.61, 0.36, 1] as const;

const SERVICES = [
  {
    title: 'Box de banheiro',
    description:
      'Box de vidro fixo, correr e articulado, fabricado com vidro temperado de segurança e perfil de alumínio. Acabamento impecável, vedação eficiente e design que valoriza o banheiro.',
  },
  {
    title: 'Vidro temperado',
    description:
      'Vidro temperado sob medida para portas, janelas, guarda-corpos, box e divisórias. Alta resistência e segurança, com corte e lapidação precisos.',
  },
  {
    title: 'Portas de vidro',
    description:
      'Portas de vidro para comércios e residências, com puxadores e ferragens de qualidade. Elegância, segurança e ótima entrada de luz natural.',
  },
  {
    title: 'Janelas de vidro',
    description:
      'Janelas de correr, basculante e maxim-ar. Vedação acústica e térmica, conforto e privacidade para o seu ambiente.',
  },
  {
    title: 'Esquadrias de alumínio',
    description:
      'Esquadrias de alumínio sob medida: janelas, portas, peitoris e fachadas. Durabilidade, resistência à corrosão e acabamento profissional.',
  },
  {
    title: 'Espelhos e fachadas',
    description:
      'Espelhos para banheiro, quarto e academias, além de fachadas de vidro e vitrines para comércio. Medição e instalação por equipe especializada.',
  },
];

export function ServicesPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <SeoHead
        title="Serviços — Box, Vidro Temperado e Esquadrias em Salvador"
        description="Serviços da KM Vidraçaria em Salvador/BA: box de banheiro, vidro temperado, portas e janelas de vidro, espelhos, fachadas e esquadrias de alumínio. Orçamento via WhatsApp (71) 98810-7367."
        path="/servicos"
      />
      <LandingNavbar />

      <main className="pt-32 pb-20">
        <div className="max-w-6xl mx-auto px-6 sm:px-8">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8 }}
            className="microlabel text-graphite mb-6"
          >
            Serviços
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease }}
            className="editorial-title text-4xl sm:text-6xl text-ink max-w-3xl"
          >
            Especialidades em vidro arquitetônico.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease }}
            className="mt-6 text-ink/60 max-w-xl leading-relaxed"
          >
            Box, vidro temperado, portas, janelas, espelhos e esquadrias de
            alumínio — sempre sob medida, em Salvador e região metropolitana.
          </motion.p>
        </div>

        <div className="max-w-6xl mx-auto px-6 sm:px-8 mt-16 border-t border-ink/10">
          {SERVICES.map((service, i) => (
            <motion.div
              key={service.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.6, delay: i * 0.05, ease }}
              className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 py-8 sm:py-10 border-b border-ink/10"
            >
              <span className="md:col-span-1 microlabel text-graphite">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h2 className="md:col-span-5 editorial-title text-2xl sm:text-3xl text-ink">
                {service.title}
              </h2>
              <p className="md:col-span-6 text-ink/60 leading-relaxed text-sm sm:text-base md:mt-2">
                {service.description}
              </p>
            </motion.div>
          ))}
        </div>

        <div className="max-w-6xl mx-auto px-6 sm:px-8 mt-14">
          <a
            href={SITE.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-3 px-7 py-4 bg-ink text-paper text-sm font-semibold rounded-full hover:bg-graphite transition-colors duration-300"
          >
            Solicitar orçamento — {SITE.phoneDisplay}
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </a>
        </div>
      </main>

      <LandingFooter />
      <CookieConsent />
    </div>
  );
}
