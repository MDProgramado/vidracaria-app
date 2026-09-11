import { motion } from 'framer-motion';
import { Bath, Ruler, Sun, DoorOpen, Shield, Building2 } from 'lucide-react';

const FEATURES = [
  {
    icon: Bath,
    title: 'Box de Banheiro em Vidro Temperado',
    description:
      'Box fixo e correr em vidro temperado com perfis de alumínio e acabamento sob medida, com segurança para o seu banheiro.',
    color: 'from-violet-500 to-purple-600',
    bgColor: 'bg-violet-50',
    iconColor: 'text-violet-600',
  },
  {
    icon: Ruler,
    title: 'Espelhos Sob Medida',
    description:
      'Espelhos de qualquer tamanho para residências, academias e comércios, com corte preciso, instalação caprichada e excelente acabamento.',
    color: 'from-blue-500 to-cyan-600',
    bgColor: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    icon: Sun,
    title: 'Envidraçamento de Sacadas',
    description:
      'Varandas envidraçadas que protegem do vento e da chuva sem esconder a vista e a luz natural — conforto e valorização do imóvel.',
    color: 'from-emerald-500 to-green-600',
    bgColor: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
  {
    icon: DoorOpen,
    title: 'Janelas e Portas de Vidro',
    description:
      'Janelas de correr e portas de vidro temperado para comércio e residência, com durabilidade, vedação e acabamento profissional.',
    color: 'from-amber-500 to-orange-600',
    bgColor: 'bg-amber-50',
    iconColor: 'text-amber-600',
  },
  {
    icon: Shield,
    title: 'Guarda-Corpo',
    description:
      'Guarda-corpos em vidro laminado ou temperado para sacadas, escadas e mezaninos — segurança e elegância sem abrir mão da vista.',
    color: 'from-rose-500 to-pink-600',
    bgColor: 'bg-rose-50',
    iconColor: 'text-rose-600',
  },
  {
    icon: Building2,
    title: 'Tampos e Fachadas Comerciais',
    description:
      'Tampos de mesa em vidro e fachadas de vidro temperado e laminado que dão presença e sofisticação ao seu estabelecimento.',
    color: 'from-teal-500 to-cyan-600',
    bgColor: 'bg-teal-50',
    iconColor: 'text-teal-600',
  },
];

const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export function FeaturesGrid() {
  return (
    <section id="features" className="py-24 bg-neutral-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-neutral-900 tracking-tight">
            Vidro sob medida para cada ambiente
          </h2>
          <p className="mt-4 text-lg text-neutral-500 max-w-2xl mx-auto">
            Medição no local, fabricação e instalação profissional com garantia de 90 dias em Salvador e região metropolitana.
          </p>
        </motion.div>

        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {FEATURES.map((feature) => (
            <motion.div
              key={feature.title}
              variants={item}
              className="group relative bg-white p-7 rounded-2xl border border-neutral-200 shadow-sm hover:shadow-md hover:border-neutral-300 transition-all duration-300 hover:-translate-y-0.5"
            >
              <div className={`w-12 h-12 ${feature.bgColor} rounded-xl flex items-center justify-center mb-5`}>
                <feature.icon size={24} className={feature.iconColor} />
              </div>
              <h3 className="text-lg font-semibold text-neutral-900 mb-2">
                {feature.title}
              </h3>
              <p className="text-neutral-500 text-sm leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
