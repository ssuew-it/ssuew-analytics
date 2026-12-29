import { use } from 'react'
import { Logotyp } from '@/components/ui/Logotyp'
import { odmiana } from '@/lib/asystent/fakty'
import { OPISY_PLANET, type Centrum } from '@/lib/centrum/model'
import { krotkaNazwa, USLUGI } from '@/lib/status/uslugi'
import { DeckTile } from './DeckTile'

export function KafelekItZDanymi({ systemy }: { systemy: Promise<Centrum | null> }) {
  return <KafelekIt dane={use(systemy)} />
}

/** `undefined` - stany jeszcze płyną; `null` - nie dało się ich odczytać. Logotypy są od razu. */
export function KafelekIt({ dane }: { dane: Centrum | null | undefined }) {
  const awarie = dane?.planety.filter((p) => p.stan === 'awaria').length ?? 0
  const wolne = dane?.planety.filter((p) => p.stan === 'wolno').length ?? 0
  const pr = dane?.planety.reduce((s, p) => s + p.pr, 0) ?? 0
  return (
    <DeckTile
      stan="zywy"
      href="/it"
      etykieta="moduł 07 · systemy samorządu"
      tytul="Zespół IT"
      span={4}
      odznaka={awarie > 0 ? odmiana(awarie, ['awaria', 'awarie', 'awarii']) : wolne > 0 ? `${wolne} zwalnia` : pr > 0 ? `${pr} PR` : undefined}
      odznakaTon={awarie + wolne > 0 ? 'uwaga' : 'info'}
    >
      <ul className="grid grid-cols-2 gap-x-3 gap-y-4 pt-1 sm:grid-cols-4 xl:grid-cols-8">
        {USLUGI.map((u) => {
          const stan = dane?.planety.find((p) => p.id === u.id)?.stan
          return (
            <li key={u.id} data-stan={stan} className="flex min-w-0 items-center gap-3 xl:flex-col xl:text-center">
              <Logotyp projekt={u.id} className="logotyp-stan h-10 w-10 sm:h-12 sm:w-12 xl:h-14 xl:w-14" />
              <span className="min-w-0 text-[12.5px] font-medium leading-tight">
                {krotkaNazwa(u.id)}
                <span className="it-stan mt-0.5 block text-[11.5px] font-normal">{stan ? OPISY_PLANET[stan] : dane === null ? 'brak danych' : 'łączę…'}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </DeckTile>
  )
}
