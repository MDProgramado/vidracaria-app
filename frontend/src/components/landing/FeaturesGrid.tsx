import { motion, useReducedMotion } from 'framer-motion';
import { Bath, Ruler, Sun, DoorOpen, Shield, Building2 } from 'lucide-react';

const ease = [0.16, 1, 0.3, 1] as const;

const FEATURES = [
  {
    icon: Bath,
    title: 'Box de Banheiro em Vidro Temperado',
    description:
      'Box fixo e correr em vidro temperado com perfis de alumínio e acabamento sob medida, com segurança para o seu banheiro.',
  },
  {
    icon: Ruler,
    title: 'Espelhos Sob Medida',
    description:
      'Espelhos de qualquer tamanho para residências, academias e comércios, com corte preciso, instalação caprichada e excelente acabamento.',
  },
  {
    icon: Sun,
    title: 'Envidraçamento de Sacadas',
    description:
      'Varandas envidraçadas que protegem do vento e da chuva sem esconder a vista e a luz natural — conforto e valorização do imóvel.',
  },
  {
    icon: DoorOpen,
    title: 'Janelas e Portas de Vidro',
    description:
      'Janelas de correr e portas de vidro temperado para comércio e residência, com durabilidade, vedação e acabamento profissional.',
  },
  {
    icon: Shield,
    title: 'Guarda-Corpo',
    description:
      'Guarda-corpos em vidro laminado ou temperado para sacadas, escadas e mezaninos — segurança e elegância sem abrir mão da vista.',
  },
  {
    icon: Building2,
    title: 'Tampos e Fachadas Comerciais',
    description:
      'Tampos de mesa em vidro e fachadas de vidro temperado e laminado que dão presença e sofisticação ao seu estabelecimento.',
  },
];

const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.09,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease } },
};

export function FeaturesGrid() {
  const reduced = useReducedMotion();
  const revealEnabled = !reduced;

  return (
    <section id="features" className="bg-paper py-20 sm:py-24 border-b border-ink/10">
      <div className="max-w-6xl mx-auto px-6 sm:px-8">
        <motion.div
          initial={revealEnabled ? { opacity: 0, y: 14 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease }}
          className="max-w-2xl mb-12"
        >
          <h2 className="editorial-title text-3xl sm:text-4xl text-ink">
            Vidro sob medida para cada ambiente
          </h2>
          <p className="mt-4 text-ink/60 leading-relaxed">
            Medição no local, fabricação e instalação profissional com garantia
            de 3 meses em Salvador e região metropolitana.
          </p>
        </motion.div>

        <motion.div
          variants={container}
          initial={revealEnabled ? 'hidden' : false}
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {FEATURES.map((feature) => (
            <motion.div
              key={feature.title}
              variants={itemVariants}
              className="group rounded-lg border border-ink/10 bg-white p-7 transition-all duration-300 hover:border-ink/20 hover:shadow-[0_20px_40px_-22px_rgba(10,10,10,0.3)]"
            >
              <feature.icon
                size={22}
                className="text-graphite group-hover:text-ink transition-colors duration-300"
              />
              <h3 className="editorial-title text-xl text-ink mt-5 mb-2">
                {feature.title}
              </h3>
              <p className="text-sm text-ink/60 leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}