import { useRef, type ComponentType } from 'react';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import { STORY_CHAPTERS, type ChapterId } from './storyChapters';
import type { MotionMode } from './useMotionMode';
import { BudgetVisual } from './visuals/BudgetVisual';
import { KanbanVisual } from './visuals/KanbanVisual';
import { ScheduleVisual } from './visuals/ScheduleVisual';
import { FinanceVisual } from './visuals/FinanceVisual';

const VISUAIS: Record<ChapterId, ComponentType> = {
  orcamento: BudgetVisual,
  producao: KanbanVisual,
  agenda: ScheduleVisual,
  financeiro: FinanceVisual,
};

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * Anima o visual de um capítulo dentro da timeline, a partir do tempo `t`.
 * Os visuais são desenhados no estado final; aqui eles "se montam".
 * Devolve uma limpeza para o que o GSAP não desfaz sozinho (texto).
 */
function animarVisual(tl: gsap.core.Timeline, visual: HTMLElement, id: ChapterId, t: number): (() => void) | void {
  const q = gsap.utils.selector(visual);

  if (id === 'orcamento') {
    tl.from(q('[data-anim="cota-h"]'), { scaleX: 0, transformOrigin: 'left center', duration: 0.4 }, t)
      .from(q('[data-anim="cota-v"]'), { scaleY: 0, transformOrigin: 'center top', duration: 0.4 }, t + 0.2)
      .from(q('[data-anim="item"]'), { autoAlpha: 0, x: -12, stagger: 0.12, duration: 0.3 }, t + 0.3);
    const total = q('[data-anim="total"]')[0] as HTMLElement | undefined;
    if (!total) return;
    const final = Number(total.dataset.valor);
    const contador = { v: 0 };
    total.textContent = reais(0);
    tl.to(contador, { v: final, duration: 0.6, ease: 'power1.out', onUpdate: () => { total.textContent = reais(contador.v); } }, t + 0.5);
    return () => { total.textContent = reais(final); };
  }

  if (id === 'producao') {
    const cartao = q('[data-anim="cartao"]');
    tl.fromTo(cartao, { xPercent: -200 }, { xPercent: -100, duration: 0.45 }, t)
      .to(cartao, { xPercent: 0, duration: 0.45 }, t + 0.65);
    return;
  }

  if (id === 'agenda') {
    tl.from(q('[data-anim="evento"]'), { y: -60, autoAlpha: 0, duration: 0.45, ease: 'power3.out' }, t)
      .from(q('[data-anim="foto"]'), { autoAlpha: 0, y: 20, duration: 0.35 }, t + 0.4)
      .fromTo(q('[data-anim="assinatura"]'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.6, ease: 'power1.inOut' }, t + 0.55);
    return;
  }

  tl.from(q('[data-anim="pagamento"]'), { autoAlpha: 0, y: -16, duration: 0.35 }, t)
    .from(q('[data-anim="barra"]'), { scaleY: 0, stagger: 0.05, duration: 0.4 }, t + 0.1)
    .from(q('[data-anim="barra-atual"]'), { scaleY: 0.45, duration: 0.5, ease: 'power2.out' }, t + 0.45);
}

export function StorySection({ mode }: { mode: MotionMode }) {
  const raiz = useRef<HTMLElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const completo = mode === 'completo';
  const n = STORY_CHAPTERS.length;

  useGSAP(
    () => {
      if (!completo) return;
      const mm = gsap.matchMedia();

      // Computador: a seção fica fixa e a rolagem passa os capítulos como um vídeo.
      mm.add('(min-width: 768px)', () => {
        const textos = gsap.utils.toArray<HTMLElement>('[data-capitulo]');
        const visuais = gsap.utils.toArray<HTMLElement>('[data-visual]');
        const limpezas: Array<() => void> = [];
        const tl = gsap.timeline({
          defaults: { ease: 'power2.inOut' },
          scrollTrigger: { trigger: palco.current, start: 'top top', end: `+=${n * 100}%`, pin: true, scrub: 1 },
        });
        tl.fromTo('[data-anim="regua"]', { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: n * 2 }, 0);
        STORY_CHAPTERS.forEach((cap, i) => {
          const inicio = i * 2;
          if (i > 0) {
            // Texto com opacity (não autoAlpha): visibility:hidden esconderia os capítulos do leitor de tela.
            tl.fromTo(textos[i], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5 }, inicio);
            tl.fromTo(visuais[i], { autoAlpha: 0, y: 60, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.6 }, inicio);
          }
          const limpar = animarVisual(tl, visuais[i], cap.id, inicio + 0.4);
          if (limpar) limpezas.push(limpar);
          if (i < n - 1) {
            tl.to(textos[i], { opacity: 0, y: -40, duration: 0.4, ease: 'power2.in' }, inicio + 1.6);
            tl.to(visuais[i], { autoAlpha: 0, y: -40, scale: 0.98, duration: 0.4, ease: 'power2.in' }, inicio + 1.6);
          }
        });
        return () => limpezas.forEach((f) => f());
      });

      // Celular: sem fixar; cada visual se monta quando entra na tela.
      mm.add('(max-width: 767px)', () => {
        const limpezas: Array<() => void> = [];
        gsap.utils.toArray<HTMLElement>('[data-visual]').forEach((visual, i) => {
          const tl = gsap.timeline({
            defaults: { ease: 'power2.inOut' },
            scrollTrigger: { trigger: visual, start: 'top 75%', toggleActions: 'play none none none' },
          });
          const limpar = animarVisual(tl, visual, STORY_CHAPTERS[i].id, 0);
          if (limpar) limpezas.push(limpar);
        });
        return () => limpezas.forEach((f) => f());
      });
    },
    { scope: raiz, dependencies: [mode] },
  );

  return (
    <section
      ref={raiz}
      id="como-funciona"
      data-testid="historia"
      data-modo={mode}
      aria-label="Como o HefoClass funciona"
      className="bg-paper text-ink"
    >
      <div ref={palco} className={completo ? 'relative md:h-screen md:overflow-hidden' : 'relative'}>
        <div className={`relative mx-auto max-w-6xl px-6 ${completo ? 'md:h-full' : ''}`}>
          {STORY_CHAPTERS.map((cap, i) => {
            const Visual = VISUAIS[cap.id];
            return (
              <div
                key={cap.id}
                id={cap.id}
                className={`grid grid-cols-1 items-center gap-10 py-16 md:grid-cols-12 md:gap-12 ${
                  completo ? 'md:absolute md:inset-x-6 md:inset-y-0 md:py-0' : 'md:py-24'
                }`}
              >
                <article data-capitulo className="md:col-span-5">
                  <p className="text-sm text-graphite">
                    <span className="tabular-nums text-ink">{String(i + 1).padStart(2, '0')}</span>
                    <span className="mx-2 inline-block h-px w-6 align-middle bg-graphite/60" />
                    {cap.label}
                  </p>
                  <h2 className="mt-5 font-serif text-[clamp(2rem,4vw,3.25rem)] font-light leading-[1.08] tracking-[-0.015em]">
                    {cap.title}
                  </h2>
                  <p className="mt-6 max-w-[42ch] text-lg leading-relaxed text-ink/70">{cap.text}</p>
                </article>
                <div data-visual className="flex justify-center md:col-span-7">
                  <Visual />
                </div>
              </div>
            );
          })}

          {completo && (
            <div className="pointer-events-none absolute inset-x-6 bottom-10 hidden md:block" aria-hidden="true">
              <div className="h-px w-full bg-ink/10">
                <div data-anim="regua" className="h-px w-full origin-left bg-vidro-noite" />
              </div>
              <div className="mt-3 grid grid-cols-4 text-xs text-graphite">
                {STORY_CHAPTERS.map((cap) => (
                  <span key={cap.id}>{cap.label}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
