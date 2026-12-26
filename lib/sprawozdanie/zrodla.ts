import { pobierzArkusz } from '@/lib/asystent/dane'
import { dzisWarszawa } from '@/lib/czas'
import { czytajKsiege } from '@/lib/dziennik/dane'
import { sprawozdanieRef } from '@/lib/firebase/admin'
import { czytajZadania } from '@/lib/orbita/dane'
import { obrazPlanera } from '@/lib/planer/obraz'
import { naIso, porownajDaty } from '@/lib/planer/trwanie'
import { wszystkieSprawy } from '@/lib/skrzynka/dane'
import { listaStron } from '@/lib/strony/dane'
import { zapytanie } from '@/lib/strony/google'
import { zbierzBilans, type Bilans } from './bilans'
import type { Zakres } from './zakres'

const albo = <T,>(nazwa: string, p: Promise<T>): Promise<T | null> =>
  p.catch((e) => {
    console.error(`[sprawozdanie] ${nazwa}:`, e)
    return null
  })

/** Sumy z Google za cały okres. Strona, która zawiodła, jest wymieniona, a nie liczona jako zero. */
async function strony(z: Zakres, dzis: string) {
  const lista = await listaStron()
  const okno = { startDate: naIso(z.od), endDate: naIso(z.do) < dzis ? naIso(z.do) : dzis }
  const wyniki = await Promise.all(lista.map(async (s) => ({ s, o: await albo(s.witryna, zapytanie(s.witryna, okno)) })))
  return {
    dane: wyniki.flatMap(({ s, o }) => (o ? [{ nazwa: s.nazwa, klikniecia: o.rows?.[0]?.clicks ?? 0, wyswietlenia: o.rows?.[0]?.impressions ?? 0 }] : [])),
    bez: wyniki.filter((x) => !x.o).map((x) => x.s.nazwa),
  }
}

export async function pobierzBilans(z: Zakres, teraz: Date): Promise<Bilans> {
  const dzis = dzisWarszawa(teraz)
  // Semestr, który się nie zaczął, nie ma czego dodać.
  const semestry = z.semestry.filter((s) => porownajDaty({ rok: s.miesiace[0].y, miesiac: s.miesiace[0].m, dzien: 1 }, dzis) <= 0)
  const [arkusz, planer, zadania, sprawy, s, ksiega] = await Promise.all([
    pobierzArkusz(),
    albo('planer', Promise.all(semestry.map((x) => obrazPlanera(x.id)))),
    albo('orbita', czytajZadania()),
    albo('skrzynka', wszystkieSprawy()),
    albo('strony', strony(z, naIso(dzis))),
    albo('dziennik', czytajKsiege()),
  ])
  return zbierzBilans(z, { arkusz, wydarzenia: planer?.flatMap((o) => o.wydarzenia) ?? null, zadania, sprawy, strony: s?.dane ?? null, stronyBezDanych: s?.bez ?? [], ksiega }, dzis)
}

/** Poprawki naniesione na szkic: identyfikator sekcji → tekst. Pusty tekst = sekcja usunięta. */
export type Poprawki = Record<string, string>

export async function czytajPoprawki(zakres: string): Promise<Poprawki> {
  const d = (await sprawozdanieRef(zakres).get()).data()?.sekcje
  return d && typeof d === 'object' ? Object.fromEntries(Object.entries(d).filter((x): x is [string, string] => typeof x[1] === 'string')) : {}
}

export async function zapiszPoprawki(zakres: string, sekcje: Poprawki, teraz: number): Promise<void> {
  await sprawozdanieRef(zakres).set({ sekcje, zmieniono: teraz })
}
