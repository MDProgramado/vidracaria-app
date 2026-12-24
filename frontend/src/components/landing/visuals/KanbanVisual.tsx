// Produção: o cartão da OS anda pelas colunas do quadro, com os nomes reais
// das etapas do sistema. Estado final: a OS está em "Pronto para instalar".
const COLUNAS = ['Aguardando compra', 'Em corte e montagem', 'Pronto para instalar'];

export function KanbanVisual() {
  return (
    <div className="w-full max-w-lg rounded-lg border border-ink/10 bg-white p-4 shadow-[0_24px_60px_-30px_rgba(15,29,31,0.45)]">
      <div className="grid grid-cols-3">
        {COLUNAS.map((coluna) => (
          <p key={coluna} className="px-2 pb-3 text-xs font-medium text-graphite">
            {coluna}
          </p>
        ))}
      </div>
      <div className="relative grid min-h-48 grid-cols-3 rounded-md bg-paper">
        {COLUNAS.map((coluna, i) => (
          <div key={coluna} className={`space-y-2 p-2 ${i > 0 ? 'border-l border-ink/5' : ''}`}>
            <div className="h-10 rounded border border-ink/5 bg-white/70" />
            {i === 0 && <div className="h-10 rounded border border-ink/5 bg-white/70" />}
          </div>
        ))}
        {/* O cartão mora na 3ª coluna; a animação o traz da 1ª (xPercent -200). */}
        <div data-anim="cartao" className="pointer-events-none absolute inset-y-0 left-2/3 w-1/3 p-2">
          <div className="mt-12 rounded border border-vidro-noite/20 bg-white p-2.5 shadow-md">
            <p className="text-sm font-medium">OS 42</p>
            <p className="text-xs text-graphite">Box de banheiro</p>
            <span className="mt-2 inline-block h-1.5 w-10 rounded-full bg-aresta" />
          </div>
        </div>
      </div>
    </div>
  );
}
