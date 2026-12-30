import { krotkaNazwa } from '@/lib/status/uslugi'
import type { RodzajZmiany, WpisWdrozenia } from '@/lib/it/wdrozenia'

const RODZAJE: Record<RodzajZmiany, { nazwa: string; styl: string }> = {
  nowe: { nazwa: 'nowe', styl: 'text-deck-accent' },
  naprawa: { nazwa: 'naprawione', styl: 'text-deck-warn' },
  zmiana: { nazwa: 'zmiana', styl: 'text-deck-muted' },
}
const dzienSlownie = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Warsaw' })

export function DziennikWdrozen({ dni }: { dni: { dzien: string; wpisy: WpisWdrozenia[] }[] }) {
  if (!dni.length) return <p className="text-[13px] text-deck-muted">Przez ostatnie 30 dni nic nowego nie trafiło na strony.</p>
  return (
    <div className="grid gap-3">
      {dni.map((d) => (
        <section key={d.dzien} className="deck-card raport-karta rounded-lg p-[18px]">
          <h2 className="text-[15px] font-semibold">{dzienSlownie(d.dzien)}</h2>
          <ul className="mt-2 grid gap-2.5">
            {d.wpisy.map((w) => (
              <li key={w.id}>
                <a href={w.url} target="_blank" rel="noopener noreferrer" className="break-words text-[13.5px] underline-offset-2 hover:text-deck-accent hover:underline">{w.tekst}</a>
                <p className="text-[12px] text-deck-muted"><span className={RODZAJE[w.rodzaj].styl}>{RODZAJE[w.rodzaj].nazwa}</span> · {krotkaNazwa(w.repo)}{w.obszar && `, ${w.obszar}`} · {w.autor}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
