import { krotkaNazwa } from '@/lib/status/uslugi'
import type { AwariaIt } from '@/lib/it/model'
import { trwanieAwarii } from '@/lib/it/odprawa'

const ILE = 6

/** Dziennik awarii. Wpisy zakłada i zamyka strażnik na GitHubie, a ludzie dopisują w nich, co pomogło. */
export function Awarie({ lista }: { lista: AwariaIt[] }) {
  const ostatnie = [...lista].sort((a, b) => b.od - a.od).slice(0, ILE)
  return (
    <section className="deck-card rounded-lg p-[18px]" aria-labelledby="it-awarie">
      <h2 id="it-awarie" className="text-[15px] font-semibold">Dziennik awarii</h2>
      {ostatnie.length === 0 ? (
        <p className="mt-1.5 text-[13px] text-deck-muted">Brak zapisanych awarii. Gdy strażnik zauważy, że strona nie odpowiada, wpis pojawi się tu sam.</p>
      ) : (
        <ul className="mt-2 grid gap-2.5">
          {ostatnie.map((a) => (
            <li key={a.url}>
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="break-words text-[13.5px] font-medium underline-offset-2 hover:text-deck-accent hover:underline">{krotkaNazwa(a.projekt)}</a>
              <p className="text-[12px] text-deck-muted"><span className={a.do === null ? 'text-deck-danger' : ''}>{trwanieAwarii(a)}</span> · {new Date(a.od).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Warsaw' })}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
