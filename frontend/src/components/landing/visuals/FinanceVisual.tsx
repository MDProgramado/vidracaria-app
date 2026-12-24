// Financeiro: o pagamento da OS entra e a barra do mês sobe.
const MESES = [
  { mes: 'Jul', altura: 46 },
  { mes: 'Ago', altura: 58 },
  { mes: 'Set', altura: 52 },
  { mes: 'Out', altura: 67 },
  { mes: 'Nov', altura: 61 },
  { mes: 'Dez', altura: 84 },
];

export function FinanceVisual() {
  return (
    <div className="w-full max-w-md rounded-lg border border-ink/10 bg-white p-6 shadow-[0_24px_60px_-30px_rgba(15,29,31,0.45)]">
      <div data-anim="pagamento" className="flex items-center justify-between rounded-md bg-paper px-4 py-3">
        <div>
          <p className="text-sm font-medium">Pagamento da OS 42 recebido</p>
          <p className="text-xs text-graphite">PIX, segunda parcela</p>
        </div>
        <p className="whitespace-nowrap font-serif text-xl tabular-nums text-[#2f7d68]">+ R$ 945,00</p>
      </div>

      <p className="mt-6 text-sm text-graphite">Recebido por mês</p>
      <div className="mt-3 flex h-40 items-end gap-3">
        {MESES.map((m, i) => (
          <div key={m.mes} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
            <div
              data-anim={i === MESES.length - 1 ? 'barra-atual' : 'barra'}
              className={`w-full origin-bottom rounded-t ${i === MESES.length - 1 ? 'bg-vidro-noite' : 'bg-aresta/50'}`}
              style={{ height: `${m.altura}%` }}
            />
            <span className="text-xs text-graphite">{m.mes}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
