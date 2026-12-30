import { odmiana } from '@/lib/asystent/fakty'
import type { TydzienPulsu } from '@/lib/planer/puls'

const krotka = (iso: string) => `${iso.slice(8)}.${iso.slice(5, 7)}`
const wydarzen = (n: number) => odmiana(n, ['wydarzenie', 'wydarzenia', 'wydarzeń'])

/** Słupek na tydzień: wysokość to liczba wydarzeń, czerwona kropka to kolizja. */
export function PulsSemestru({ puls }: { puls: TydzienPulsu[] }) {
  const maks = Math.max(...puls.map((t) => t.ile), 0)
  if (!maks) return null
  const szczyt = puls.find((t) => t.ile === maks)!
  const kolizje = puls.reduce((s, t) => s + t.kolizje, 0)
  const zKolizja = kolizje ? `, dni z kolizją: ${kolizje}` : ''
  return (
    <div className="mt-3">
      <div role="img" aria-label={`Wydarzenia w ${puls.length} tygodniach. Najwięcej od ${krotka(szczyt.od)}: ${wydarzen(maks)}${zKolizja}.`} className="puls">
        {puls.map((t, i) => (
          <span key={t.od} className="puls-tydzien" data-teraz={i === 0 || undefined} title={`${krotka(t.od)}-${krotka(t.do)}: ${wydarzen(t.ile)}${t.kolizje ? ', jest kolizja' : ''}`}>
            {t.kolizje > 0 && <i className="puls-kolizja" />}
            <span className="puls-slupek" data-szczyt={t.ile === maks || undefined} style={{ height: `${Math.max(6, Math.round((t.ile / maks) * 100))}%`, animationDelay: `${i * 35}ms` }} />
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-[11.5px] text-deck-muted">
        Wydarzenia tydzień po tygodniu. Najwięcej: {krotka(szczyt.od)}-{krotka(szczyt.do)} ({maks}).
        {kolizje > 0 && <span className="text-deck-danger"> Dni z kolizją: {kolizje}.</span>}
      </p>
    </div>
  )
}
