import { pobierzArkusz, pobierzPlaner, type DaneArkusza, type StanPlanera } from '@/lib/asystent/dane'
import { dzisWarszawa } from '@/lib/czas'
import { czytajKsiege } from '@/lib/dziennik/dane'
import type { Ksiega } from '@/lib/dziennik/typy'
import { czytajZadania } from '@/lib/orbita/dane'
import type { Zadanie } from '@/lib/orbita/typy'
import { biezacySemestr } from '@/lib/planer/semestry'
import { czytajStan, liczniki, sprawyPoTerminie } from '@/lib/skrzynka/dane'
import type { LicznikiSkrzynki } from '@/lib/skrzynka/typy'
import { statystykiStron } from '@/lib/strony/dane'
import type { WynikStrony } from '@/lib/strony/model'
import { czytajDecyzje } from './dane'
import { widoczne, type Decyzja } from './decyzje'
import { zbierzNaDzis, type PozycjaNaDzis, type SkrzynkaNaDzis } from './lista'

/** Starsze sprawy po terminie są na liście jednym wierszem - inaczej zasypałyby dzisiejsze. */
const DNI_SWIEZE = 30
const ILE_SPRAW = 5

/** Obietnice modułów. `null` - źródła nie dało się odczytać. */
export interface ObietniceNaDzis {
  arkusz: Promise<DaneArkusza>
  planer: Promise<StanPlanera>
  liczniki: Promise<LicznikiSkrzynki | null>
  ksiega: Promise<Ksiega | null>
  zadania: Promise<Zadanie[] | null>
  strony: Promise<WynikStrony[] | null>
}

const albo = <T,>(nazwa: string, p: Promise<T>): Promise<T | null> =>
  p.catch((e) => {
    console.error(`[na dziś] ${nazwa}:`, e)
    return null
  })

/** Pyta wszystkie moduły naraz. Kokpit podaje własne obietnice, które i tak ma dla kafelków. */
export function zapytajModuly(teraz: Date): ObietniceNaDzis {
  return {
    arkusz: pobierzArkusz(),
    planer: pobierzPlaner(biezacySemestr(teraz).id, 'owner'),
    liczniki: albo('skrzynka', liczniki(teraz.getTime())),
    ksiega: albo('dziennik', czytajKsiege()),
    zadania: albo('orbita', czytajZadania()),
    strony: albo('strony', statystykiStron(teraz)),
  }
}

async function skrzynkaNaDzis(teraz: number, l: Promise<LicznikiSkrzynki | null>): Promise<SkrzynkaNaDzis | null> {
  const [x, stan, sprawy] = await Promise.all([l, czytajStan(), sprawyPoTerminie(teraz, DNI_SWIEZE, ILE_SPRAW)])
  if (!x) return null
  return { stan: x.stan, watchWygasa: stan?.watchWygasa ?? null, limitZwrotek: stan?.limitZwrotek ?? null, ostatniaSynchronizacja: x.ostatniaSynchronizacja, poTerminie: x.poTerminie, sprawy }
}

/** Lista bez spraw odhaczonych i odłożonych. */
export async function pobierzNaDzis(teraz: Date, o: ObietniceNaDzis = zapytajModuly(teraz)): Promise<PozycjaNaDzis[]> {
  const [arkusz, planer, skrzynka, dziennik, orbita, strony, decyzje] = await Promise.all([
    o.arkusz,
    o.planer,
    albo('skrzynka', skrzynkaNaDzis(teraz.getTime(), o.liczniki)),
    o.ksiega,
    o.zadania,
    o.strony,
    // Nieczytelne decyzje pokażą za dużo, nigdy za mało.
    albo('decyzje', czytajDecyzje()).then((d): Decyzja[] => d ?? []),
  ])
  const wszystkie = zbierzNaDzis({ dzis: dzisWarszawa(teraz), teraz: teraz.getTime(), arkusz, planer, skrzynka, dziennik, orbita, strony })
  return widoczne(wszystkie, decyzje, teraz.getTime())
}
