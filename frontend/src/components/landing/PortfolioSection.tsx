import { useCallback, useState } from 'react';
import type { MouseEvent } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';

const ease = [0.16, 1, 0.3, 1] as const;

const PROJECTS = [
  {
    src: '/portfolio/fachada-comercial.jpg',
    cat: 'Fachada',
    name: 'Fachada comercial',
  },
  {
    src: '/portfolio/box-suite.jpg',
    cat: 'Box de vidro',
    name: 'Box de vidro — suíte',
  },
  {
    src: '/portfolio/porta-cozinha.jpg',
    cat: 'Porta de vidro',
    name: 'Porta de vidro — cozinha',
  },
  {
    src: '/portfolio/box-banheiro.jpg',
    cat: 'Box de vidro',
    name: 'Box de vidro — banheiro',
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

function ProjectCard({ project }: { project: (typeof PROJECTS)[number] }) {
  const reduced = useReducedMotion();
  const [canHover] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover)').matches
  );
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const spring = { stiffness: 150, damping: 20 };
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [6, -6]), spring);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-6, 6]), spring);

  const onMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      mx.set((e.clientX - rect.left) / rect.width - 0.5);
      my.set((e.clientY - rect.top) / rect.height - 0.5);
    },
    [mx, my]
  );

  const onMouseLeave = useCallback(() => {
    mx.set(0);
    my.set(0);
  }, [mx, my]);

  const tiltEnabled = canHover && !reduced;

  return (
    <motion.div variants={itemVariants}>
      <motion.div
        onMouseMove={tiltEnabled ? onMouseMove : undefined}
        onMouseLeave={tiltEnabled ? onMouseLeave : undefined}
        style={
          tiltEnabled ? { rotateX, rotateY, transformPerspective: 800 } : undefined
        }
        className="overflow-hidden rounded-md border border-ink/10 bg-white transition-shadow duration-150 group-hover:shadow-[0_20px_40px_-22px_rgba(10,10,10,0.4)]"
      >
        <img
          src={project.src}
          alt={`${project.name} — ${project.cat} por KM Vidraçaria`}
          loading="lazy"
          className="aspect-[3/4] w-full object-cover"
        />
      </motion.div>
      <p className="microlabel text-graphite mt-4">{project.cat}</p>
      <h3 className="editorial-title text-lg text-ink mt-1.5">{project.name}</h3>
    </motion.div>
  );
}

export function PortfolioSection() {
  const reduced = useReducedMotion();
  const revealEnabled = !reduced;

  return (
    <section id="portfolio" className="bg-paper py-20 sm:py-24 border-b border-ink/10">
      <div className="max-w-6xl mx-auto px-6 sm:px-8">
        <motion.div
          initial={revealEnabled ? { opacity: 0, y: 14 } : false}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease }}
          className="flex flex-wrap items-end justify-between gap-6 mb-10"
        >
          <h2 className="editorial-title text-3xl sm:text-4xl text-ink">
            Projetos entregues
          </h2>
          <p className="max-w-sm text-sm text-ink/60 leading-relaxed">
            Trabalhos recentes em fachada, esquadria e box de vidro sob medida.
          </p>
        </motion.div>

        <motion.div
          variants={container}
          initial={revealEnabled ? 'hidden' : false}
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          className="group grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10"
        >
          {PROJECTS.map((project) => (
            <ProjectCard key={project.name} project={project} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}