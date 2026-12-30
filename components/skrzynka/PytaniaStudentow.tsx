import { odmiana } from '@/lib/asystent/fakty'
import type { Pytania } from '@/lib/skrzynka/pytania'

/** Tematy, które wracają. Podpowiedź, co opisać na stronie, żeby nie trzeba było pytać. */
export function PytaniaStudentow({ p, zGoogle }: { p: Pytania; zGoogle: boolean }) {
  const najwiecej = Math.max(1, ...p.tematy.map((t) => t.maile))
  return (
    <section className="deck-card raport-karta mt-3 rounded-lg p-[18px]">
      <h2 className="text-[15px] font-semibold">O co pytają studenci</h2>
      <p className="mt-1 text-[12.5px] text-deck-muted">Co wraca najczęściej, warto opisać na stronie Samorządu.</p>
      {p.tematy.length ? (
        <ul className="mt-3 space-y-2.5">
          {p.tematy.map((t) => (
            <li key={t.temat} className="grid items-center gap-x-3 gap-y-1 text-[12.5px] sm:grid-cols-[230px_1fr_190px]">
              <span className="font-medium">{t.temat}</span>
              <span className="h-2.5 rounded-sm bg-white/5" aria-hidden="true">
                <span className="block h-full rounded-sm bg-deck-accent/70" style={{ width: `${(t.maile / najwiecej) * 100}%` }} />
              </span>
              <span className="tabular-nums text-deck-muted sm:text-right">
                {[t.maile ? odmiana(t.maile, ['mail', 'maile', 'maili']) : null, t.google ? `${t.google.toLocaleString('pl-PL')} razy w Google` : null].filter(Boolean).join(', ')}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[12.5px] text-deck-muted">Żaden temat nie wrócił jeszcze u trzech różnych osób.</p>
      )}
      <p className="mt-3 text-[12px] leading-relaxed text-deck-muted">
        Liczymy tematy maili od studentów ({p.maile}), bez zaglądania w treść. Temat pojawia się tu dopiero od trzech różnych osób.
        {p.pozaLista > 0 && ` Poza listą: ${odmiana(p.pozaLista, ['mail', 'maile', 'maili'])}.`}
        {zGoogle && ' „W Google” to liczba wyświetleń naszych stron po takim zapytaniu w ostatnich 28 dniach, tylko z najpopularniejszych zapytań.'}
      </p>
    </section>
  )
}
