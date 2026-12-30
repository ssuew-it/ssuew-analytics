import { konstelacja } from '@/lib/it/konstelacja'
import { doUsuniecia, kolejkaIt, type RepoIt } from '@/lib/it/model'
import { krotkaNazwa } from '@/lib/status/uslugi'
import { Logotyp } from '@/components/ui/Logotyp'
import { Awarie } from './Awarie'
import { Kolejka, type OpisyKolejki } from './Kolejka'
import { MapaIt } from './MapaIt'
import { Przypnij } from './Przypnij'

const LINK = 'break-words underline-offset-2 hover:text-deck-accent hover:underline'

export function SzkieletIt() {
  return <div className="deck-card h-64 animate-pulse rounded-lg" role="status" aria-label="Pytam GitHub" />
}

/** Góra ekranu: najpierw to, co czeka na decyzję, potem systemy. */
export function PanelIt({ repozytoria, teraz, naTablicy = [], opisy }: { repozytoria: RepoIt[]; teraz: number; naTablicy?: string[]; opisy?: OpisyKolejki }) {
  return (
    <div className="grid gap-3">
      <Kolejka pozycje={kolejkaIt(repozytoria, teraz)} opisy={opisy} naTablicy={naTablicy} teraz={teraz} />
      <MapaIt planety={konstelacja(repozytoria, teraz)} />
    </div>
  )
}

/** Dół ekranu: rzeczy bez pośpiechu. Sekcja bez treści się nie pokazuje, bo pusta kratka nic nie mówi. */
export function DodatkiIt({ repozytoria, naTablicy = [] }: { repozytoria: RepoIt[]; naTablicy?: string[] }) {
  const awarie = repozytoria.flatMap((r) => r.awarie)
  const naStart = repozytoria.flatMap((r) => r.naStart.map((z) => ({ ...z, repo: r.nazwa })))
  const zbedne = repozytoria.map((r) => ({ r, galezie: r.galezie.filter(doUsuniecia) })).filter((x) => x.galezie.length)
  if (!awarie.length && !naStart.length && !zbedne.length) return null
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      {naStart.length > 0 && (
        <section className="deck-card rounded-lg p-[18px]" aria-labelledby="it-na-start">
          <h2 id="it-na-start" className="text-[15px] font-semibold">Zadania na start</h2>
          <ul className="mt-2 grid gap-2">
            {naStart.map((z) => (
              <li key={z.url} className="flex items-center gap-3">
                <Logotyp projekt={z.repo} className="h-8 w-8" />
                <span className="min-w-0 flex-1 text-[13.5px]">
                  <a href={z.url} target="_blank" rel="noopener noreferrer" className={LINK}>{z.tytul}</a>
                  <span className="block text-[12px] text-deck-muted">{krotkaNazwa(z.repo)}</span>
                </span>
                {!naTablicy.includes(z.url) && <Przypnij tytul={z.tytul} projekt={z.repo} link={z.url} />}
              </li>
            ))}
          </ul>
        </section>
      )}
      {zbedne.length > 0 && (
        <section className="deck-card rounded-lg p-[18px]" aria-labelledby="it-porzadki">
          <h2 id="it-porzadki" className="text-[15px] font-semibold">Gałęzie do usunięcia</h2>
          <p className="mt-1 text-[12.5px] text-deck-muted">Ich zmiany są już na głównej. Usuniesz je na GitHubie ikoną kosza.</p>
          <ul className="mt-2.5 grid gap-2.5">
            {zbedne.map(({ r, galezie }) => (
              <li key={r.nazwa} className="flex gap-3">
                <Logotyp projekt={r.nazwa} className="h-8 w-8" />
                <span className="min-w-0 text-[13.5px]">
                  <a href={`${r.url}/branches`} target="_blank" rel="noopener noreferrer" className={LINK}>{krotkaNazwa(r.nazwa)}: otwórz listę gałęzi</a>
                  <span className="block break-all font-mono text-[12px] text-deck-muted">{galezie.map((g) => g.nazwa).join(', ')}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {awarie.length > 0 && <Awarie lista={awarie} />}
    </div>
  )
}
