import { motion } from 'framer-motion';
import { Star } from 'lucide-react';

const TESTIMONIALS = [
  {
    quote:
      'A medição foi precisa e a instalação impecável. O box do banheiro ficou perfeito e a equipe ainda deixou tudo limpo após o serviço.',
    name: 'Mariana Costa',
    role: 'Arquiteta — Pituba, Salvador',
    initials: 'MC',
  },
  {
    quote:
      'Pedido o orçamento pelo WhatsApp e tudo foi muito rápido. O envidraçamento da sacada valorizou muito o apartamento.',
    name: 'João Pedro Santana',
    role: 'Engenheiro — Caminho das Árvores, Salvador',
    initials: 'JS',
  },
  {
    quote:
      'Os espelhos sob medida ficaram lindos na sala de jantar. Acabamento caprichado e prazo cumprido. Recomendo a KM Vidraçaria.',
    name: 'Renata Souza',
    role: 'Cliente — Brotas, Salvador',
    initials: 'RS',
  },
];

const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export function TestimonialsSection() {
  return (
    <section id="testimonials" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <h2 className="text-3xl sm:text-4xl font-bold text-neutral-900 tracking-tight">
            O que nossos clientes dizem
          </h2>
          <p className="mt-4 text-lg text-neutral-500 max-w-2xl mx-auto">
            Clientes atendidos com box, espelhos e envidraçamento em Salvador e região.
          </p>
        </motion.div>

        <motion.div
          variants={container}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {TESTIMONIALS.map((testimonial) => (
            <motion.div
              key={testimonial.name}
              variants={item}
              className="relative bg-neutral-50 p-7 rounded-2xl border border-neutral-200"
            >
              <div className="flex gap-1 mb-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={16} className="fill-amber-400 text-amber-400" />
                ))}
              </div>
              <p className="text-neutral-700 text-sm leading-relaxed mb-6 italic">
                &ldquo;{testimonial.quote}&rdquo;
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm shrink-0">
                  {testimonial.initials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    {testimonial.name}
                  </p>
                  <p className="text-xs text-neutral-500">{testimonial.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
