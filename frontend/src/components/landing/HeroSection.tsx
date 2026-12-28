import { lazy, Suspense, useRef } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { DemoButton } from './DemoButton';
import { ReservaSemCena } from './ReservaSemCena';
import type { MotionMode } from './useMotionMode';

const GlassScene = lazy(() => import('./GlassScene'));

const TITULO = 'Do orçamento à instalação, sem papel.';

/** Cotas de desenho técnico em volta da placa: 1.200 × 2.100 mm. */
function Cotas() {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <div className="relative aspect-[4/7] h-[74%]">
        <div data-anim="cota" className="absolute -top-8 left-0 right-0 flex items-center gap-2 text-aresta">
          <span className="h-3 w-px bg-aresta" />
          <span className="h-px flex-1 bg-aresta/60" />
          <span className="text-xs tabular-nums tracking-wide">1.200 mm</span>
          <span className="h-px flex-1 bg-aresta/60" />
          <span className="h-3 w-px bg-aresta" />
        </div>
        <div data-anim="cota" className="absolute -right-10 top-0 bottom-0 flex flex-col items-center gap-2 text-aresta">
          <span className="h-px w-3 bg-aresta" />
          <span className="w-px flex-1 bg-aresta/60" />
          <span className="text-xs tabular-nums tracking-wide [writing-mode:vertical-rl]">2.100 mm</span>
          <span className="w-px flex-1 bg-aresta/60" />
          <span className="h-px w-3 bg-aresta" />
        </div>
      </div>
    </div>
  );
}

/** Placa de vidro parada, para quem pede menos movimento ou não tem WebGL. */
function VidroEstatico() {
  return (
    <div data-testid="vidro-estatico" className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <div className="relative aspect-[4/7] h-[74%] overflow-hidden rounded-[3px] border border-aresta/70 bg-gradient-to-br from-aresta/25 via-white/[0.04] to-aresta/15 shadow-[inset_0_0_40px_rgba(134,205,184,0.18)]">
        <div className="absolute -left-1/4 top-0 h-full w-1/3 rotate-12 bg-white/10 blur-md" />
      </div>
    </div>
  );
}

export function HeroSection({ mode }: { mode: MotionMode }) {
  const raiz = useRef<HTMLElement>(null);
  const progresso = useRef(0);

  useGSAP(
    () => {
      if (mode !== 'completo') return;
      // Um momento só: o título sobe palavra por palavra, as cotas se desenham,
      // depois entram a frase e os botões.
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-anim="palavra"]', { yPercent: 110, duration: 0.9, stagger: 0.06 })
        .from('[data-anim="cota"]', { opacity: 0, scale: 0.9, duration: 0.6, ease: 'power2.inOut' }, '-=0.5')
        .from('[data-anim="apoio"]', { y: 16, opacity: 0, duration: 0.5, stagger: 0.08 }, '-=0.4');

      ScrollTrigger.create({
        trigger: raiz.current,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          progresso.current = self.progress;
        },
      });
    },
    { scope: raiz, dependencies: [mode] },
  );

  return (
    <section
      ref={raiz}
      className="relative overflow-hidden bg-vidro-noite text-paper"
      aria-labelledby="titulo-abertura"
    >
      <div className="mx-auto grid min-h-[100svh] max-w-6xl grid-cols-1 items-center gap-8 px-6 pb-16 pt-28 md:grid-cols-12 md:gap-6 md:pb-24">
        <div className="md:col-span-7">
          <p data-anim="apoio" className="mb-6 text-sm text-aresta">
            Sistema para vidraçarias
          </p>
          <h1
            id="titulo-abertura"
            className="font-serif text-[clamp(2.75rem,7vw,5.5rem)] font-light leading-[1.02] tracking-[-0.02em]"
          >
            {TITULO.split(' ').map((palavra, i) => (
              <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                <span data-anim="palavra" className="inline-block">
                  {palavra}
                  {'\u00a0'}
                </span>
              </span>
            ))}
          </h1>
          <p data-anim="apoio" className="mt-8 max-w-[34ch] text-lg leading-relaxed text-paper/75">
            O HefoClass junta orçamento, produção, agenda e financeiro da sua vidraçaria num lugar só.
          </p>
          <div data-anim="apoio" className="mt-10 flex flex-wrap items-center gap-4">
            <DemoButton variant="claro" />
            <Link
              to="/login"
              className="rounded-full px-5 py-3.5 text-base text-paper/80 underline-offset-4 transition-colors duration-150 hover:text-paper hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-aresta"
            >
              Entrar
            </Link>
          </div>
        </div>

        <div className="relative h-[52svh] md:col-span-5 md:h-[72svh]">
          {mode === 'completo' ? (
            <ReservaSemCena reserva={<VidroEstatico />}>
              <Suspense fallback={null}>
                <GlassScene progress={progresso} />
              </Suspense>
            </ReservaSemCena>
          ) : (
            <VidroEstatico />
          )}
          <Cotas />
        </div>
      </div>
    </section>
  );
}
