import { motion, useReducedMotion } from 'framer-motion';

const ease = [0.16, 1, 0.3, 1] as const;

const SPECS = [
  { label: 'Anos de atuação', value: '10 anos' },
  { label: 'Área de atendimento', value: 'Salvador/Região Metropolitana' },
  { label: 'Tipos de vidro', value: 'Temperado, laminado' },
  { label: 'Marcas/fornecedores', value: 'Saint-Gobain, Pilkington, AGC' },
  { label: 'Garantia', value: '3 meses' },
];

export function CredibilitySection() {
  const reduced = useReducedMotion();
  const revealEnabled = !reduced;

  return (
    <section id="tecnico" className="bg-paper py-20 sm:py-24 border-b border-ink/10">
      <div className="max-w-6xl mx-auto px-6 sm:px-8">
        <motion.div
          initial={revealEnabled ? { opacity: 0, y: 14 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease }}
          className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-16"
        >
          <div>
            <h2 className="editorial-title text-3xl sm:text-4xl text-ink mb-5">
              Especificações técnicas
            </h2>
            <p className="text-[15px] text-ink/60 leading-relaxed max-w-md">
              Trabalhamos com vidro temperado e laminado, seguindo normas
              técnicas do setor, com atenção à precisão de medida e ao
              acabamento.
            </p>
          </div>

          <ul className="tech-list">
            {SPECS.map((spec) => (
              <li
                key={spec.label}
                className="flex items-baseline justify-between gap-6 py-3.5 border-b border-ink/10 text-[15px]"
              >
                <span className="text-ink/70">{spec.label}</span>
                <span className="text-ink font-medium text-right">
                  {spec.value}
                </span>
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}