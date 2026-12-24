// Agenda e instalação: a OS cai num dia da semana; depois chegam a foto da obra
// e a assinatura do cliente.
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function ScheduleVisual() {
  return (
    <div className="w-full max-w-lg space-y-4">
      <div className="rounded-lg border border-ink/10 bg-white p-4 shadow-[0_24px_60px_-30px_rgba(15,29,31,0.45)]">
        <div className="grid grid-cols-6 gap-1.5">
          {DIAS.map((dia, i) => (
            <div key={dia} className="min-h-28 rounded bg-paper p-1.5">
              <p className="text-xs text-graphite">{dia}</p>
              {i === 1 && <div className="mt-2 h-6 rounded bg-ink/10" />}
              {i === 3 && (
                <div data-anim="evento" className="mt-2 rounded bg-vidro-noite p-1.5 text-paper">
                  <p className="text-[11px] font-medium leading-tight">8h</p>
                  <p className="text-[11px] leading-tight text-paper/70">OS 42</p>
                </div>
              )}
              {i === 4 && <div className="mt-8 h-6 rounded bg-ink/10" />}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div data-anim="foto" className="flex aspect-[4/3] items-end rounded-lg bg-gradient-to-br from-aresta/40 to-vidro-noite/80 p-3">
          <p className="text-xs text-paper">Foto da instalação</p>
        </div>
        <div className="flex flex-col justify-between rounded-lg border border-ink/10 bg-white p-3">
          <svg viewBox="0 0 160 60" className="w-full" aria-hidden="true">
            <path
              data-anim="assinatura"
              d="M6 44 C 18 10, 30 10, 34 38 S 52 56, 60 30 S 78 8, 86 34 S 104 50, 116 26 S 140 20, 154 30"
              fill="none"
              stroke="#0f1d1f"
              strokeWidth="2"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset="0"
            />
          </svg>
          <p className="border-t border-ink/10 pt-1 text-xs text-graphite">Assinatura do cliente</p>
        </div>
      </div>
    </div>
  );
}
