import { DemoButton } from './DemoButton';

export function CtaSection() {
  return (
    <section className="bg-vidro-noite text-paper" aria-labelledby="titulo-fechamento">
      <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
        <div className="max-w-2xl border-l border-aresta/60 pl-6 md:pl-10">
          <h2
            id="titulo-fechamento"
            className="font-serif text-[clamp(2.25rem,5vw,4rem)] font-light leading-[1.05] tracking-[-0.02em]"
          >
            Quer ver o HefoClass na sua vidraçaria?
          </h2>
          <p className="mt-6 text-lg text-paper/75">Chame no WhatsApp e marque uma demonstração.</p>
          <div className="mt-10">
            <DemoButton variant="claro" />
          </div>
        </div>
      </div>
    </section>
  );
}
