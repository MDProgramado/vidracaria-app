import { motion, useReducedMotion } from 'framer-motion';

const ease = [0.16, 1, 0.3, 1] as const;

const STEPS = [
  {
    num: '01',
    title: 'Visita técnica',
    text: 'Levantamento de medidas e avaliação do local diretamente na obra ou imóvel.',
  },
  {
    num: '02',
    title: 'Projeto executivo',
    text: 'Especificação de vidro, ferragem e acabamento de acordo com o projeto de arquitetura.',
  },
  {
    num: '03',
    title: 'Fabricação',
    text: 'Corte e têmpera sob medida, com controle de precisão e prazo definido.',
  },
  {
    num: '04',
    title: 'Instalação',
    text: 'Instalação coordenada com o cronograma da obra, sem ser gargalo pras outras equipes.',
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

export function ProcessSection() {
  const reduced = useReducedMotion();
  const revealEnabled = !reduced;

  return (
    <section id="processo" className="bg-paper py-20 sm:py-24 border-b border-ink/10">
      <div className="max-w-6xl mx-auto px-6 sm:px-8">
        <motion.h2
          initial={revealEnabled ? { opacity: 0, y: 14 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease }}
          className="editorial-title text-3xl sm:text-4xl text-ink mb-12"
        >
          Como trabalhamos
        </motion.h2>

        <motion.div
          variants={container}
          initial={revealEnabled ? 'hidden' : false}
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-6 lg:gap-8"
        >
          {STEPS.map((step) => (
            <motion.div key={step.num} variants={itemVariants}>
              <p className="editorial-title text-3xl text-graphite mb-3">
                {step.num}
              </p>
              <h3 className="editorial-title text-lg text-ink mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-ink/60 leading-relaxed">{step.text}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}