// Orçamento: a placa ganha medidas, os itens entram e o total se monta.
// Os valores são de exemplo. A animação (StorySection) parte deste estado final.
const ITENS = [
  { nome: 'Vidro temperado 8 mm incolor', detalhe: '1,20 × 2,10 m = 2,52 m²', valor: 'R$ 1.134,00' },
  { nome: 'Kit box de correr', detalhe: 'alumínio preto fosco', valor: 'R$ 486,00' },
  { nome: 'Instalação', detalhe: '1 vão', valor: 'R$ 270,00' },
];

export function BudgetVisual() {
  return (
    <div className="w-full max-w-md rounded-lg border border-ink/10 bg-white p-6 shadow-[0_24px_60px_-30px_rgba(15,29,31,0.45)]">
      <div className="flex items-baseline justify-between">
        <p className="font-serif text-xl">Orçamento nº 42</p>
        <p className="text-sm text-graphite">Box de banheiro</p>
      </div>

      <div className="mt-6 flex items-center gap-6">
        <svg viewBox="0 0 120 170" className="h-36 w-auto shrink-0" aria-hidden="true">
          <rect x="18" y="22" width="80" height="130" rx="1.5" fill="#86cdb8" fillOpacity="0.16" stroke="#0f1d1f" strokeWidth="1.2" />
          <g data-anim="cota-h" stroke="#2f7d68" strokeWidth="1">
            <line x1="18" y1="10" x2="98" y2="10" />
            <line x1="18" y1="6" x2="18" y2="14" />
            <line x1="98" y1="6" x2="98" y2="14" />
          </g>
          <g data-anim="cota-v" stroke="#2f7d68" strokeWidth="1">
            <line x1="110" y1="22" x2="110" y2="152" />
            <line x1="106" y1="22" x2="114" y2="22" />
            <line x1="106" y1="152" x2="114" y2="152" />
          </g>
        </svg>
        <ul className="flex-1 space-y-3 text-sm">
          {ITENS.map((item) => (
            <li key={item.nome} data-anim="item" className="flex items-start justify-between gap-3 border-b border-ink/5 pb-2">
              <span>
                <span className="block font-medium">{item.nome}</span>
                <span className="block text-graphite">{item.detalhe}</span>
              </span>
              <span className="whitespace-nowrap tabular-nums">{item.valor}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex items-baseline justify-between">
        <p className="text-sm text-graphite">Total</p>
        <p data-anim="total" data-valor="1890" className="font-serif text-3xl tabular-nums">
          R$ 1.890,00
        </p>
      </div>
    </div>
  );
}
