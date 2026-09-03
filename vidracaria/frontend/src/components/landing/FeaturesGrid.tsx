import { motion } from 'framer-motion';
import { Brain, Kanban, CalendarDays, DollarSign, Camera, Shield } from 'lucide-react';

const FEATURES = [
  {
    icon: Brain,
    title: 'IA de Orçamento',
    description:
      'Crie orçamentos por texto ou áudio. A inteligência artificial interpreta suas medições e gera o orçamento completo em segundos.',
    color: 'from-violet-500 to-purple-600',
    bgColor: 'bg-violet-50',
    iconColor: 'text-violet-600',
  },
  {
    icon: Kanban,
    title: 'Kanban de Produção',
    description:
      'Acompanhe cada etapa da produção com visual intuitivo. Do orçamento aprovado até a instalação, nada passa despercebido.',
    color: 'from-blue-500 to-cyan-600',
    bgColor: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    icon: CalendarDays,
    title: 'Agenda de Instalações',
    description:
      'Organize visitas técnicas e instalações com agenda integrada. Equipe sempre sabe onde e quando comparecer.',
    color: 'from-emerald-500 to-green-600',
    bgColor: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
  {
    icon: DollarSign,
    title: 'Financeiro Completo',
    description:
      'Controle pagamentos, receitas, despesas e fluxo de caixa. Relatórios claros para tomar decisões assertivas.',
    color: 'from-amber-500 to-orange-600',
    bgColor: 'bg-amber-50',
    iconColor: 'text-amber-600',
  },
  {
    icon: Camera,
    title: 'Baixa com Foto e Assinatura',
    description:
      'Finalize instalações com registro fotográfico e assinatura digital do cliente. Prova solidária de que tudo foi entregue.',
    color: 'from-rose-500 to-pink-600',
    bgColor: 'bg-rose-50',
    iconColor: 'text-rose-600',
  },
  {
    icon: Shield,
    title: 'Segurança LGPD',
    description:
      'Dados dos seus clientes protegidos em conformidade com a Lei Geral de Proteção de Dados. Total tranquilidade.',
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
            Tudo que sua vidraçaria precisa
          </h2>
          <p className="mt-4 text-lg text-neutral-500 max-w-2xl mx-auto">
            Funcionalidades pensadas especificamente para o dia a dia de vidraçarias e vidraceiros profissionais.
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
