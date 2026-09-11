import { motion } from 'framer-motion';
import { SeoHead } from '../../components/shared/SeoHead';
import { MessageCircle, Instagram, Mail, MapPin } from 'lucide-react';
import { SITE } from '../../config/site';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { CookieConsent } from '../../components/CookieConsent';

const ease = [0.22, 0.61, 0.36, 1] as const;

const CONTACTS = [
  {
    icon: MessageCircle,
    title: 'WhatsApp',
    subtitle: SITE.phoneDisplay,
    cta: 'Chamar no WhatsApp →',
    href: SITE.whatsapp,
    external: true,
  },
  {
    icon: Instagram,
    title: 'Instagram',
    subtitle: `@${SITE.instagram}`,
    cta: 'Ver nossos trabalhos →',
    href: SITE.instagramUrl,
    external: true,
  },
  {
    icon: Mail,
    title: 'E-mail',
    subtitle: SITE.email,
    cta: '',
    href: `mailto:${SITE.email}`,
    external: false,
  },
];

export function ContactPage() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <SeoHead
        title="Contato — KM Vidraçaria Salvador"
        description="Fale com a KM Vidraçaria em Salvador/BA. Orçamento gratuito pelo WhatsApp (71) 98810-7367. Box de banheiro, vidro temperado, portas, janelas e esquadrias de alumínio."
        path="/contato"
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
            Contato
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease }}
            className="editorial-title text-4xl sm:text-6xl text-ink"
          >
            Vamos conversar.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease }}
            className="mt-6 text-ink/60 max-w-xl leading-relaxed"
          >
            Peça seu orçamento gratuito. Atendemos em {SITE.city} e região metropolitana.
          </motion.p>
        </div>

        <div className="max-w-6xl mx-auto px-6 sm:px-8 mt-16 grid grid-cols-1 md:grid-cols-3 gap-px bg-ink/10 border border-ink/10">
          {CONTACTS.map((c, i) => (
            <motion.a
              key={c.title}
              href={c.href}
              {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.6, delay: i * 0.1, ease }}
              className="group bg-paper p-8 sm:p-10 flex flex-col justify-between min-h-[220px] hover:bg-ink hover:text-paper transition-colors duration-300"
            >
              <div>
                <c.icon size={22} className="text-ink group-hover:text-paper transition-colors" />
                <h2 className="editorial-title text-2xl mt-6 text-ink group-hover:text-paper transition-colors">
                  {c.title}
                </h2>
                <p className="mt-2 text-sm text-ink/60 group-hover:text-paper/60 transition-colors">
                  {c.subtitle}
                </p>
              </div>
              <p className="mt-6 text-sm font-medium text-ink/70 group-hover:text-paper transition-colors">
                {c.cta}
              </p>
            </motion.a>
          ))}
        </div>

        <div className="max-w-6xl mx-auto px-6 sm:px-8 mt-12 flex items-start gap-4">
          <div className="w-10 h-10 rounded-full border border-ink/20 flex items-center justify-center shrink-0">
            <MapPin size={16} className="text-ink/60" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">Atendimento</h3>
            <p className="text-ink/60 text-sm mt-1">
              {SITE.city} - {SITE.state} e região metropolitana · Medição no local sob agendamento
            </p>
          </div>
        </div>
      </main>

      <LandingFooter />
      <CookieConsent />
    </div>
  );
}
