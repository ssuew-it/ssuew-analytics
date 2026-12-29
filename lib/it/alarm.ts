import type { TrescPowiadomienia } from '@/lib/nadzis/tresc'
import { krotkaNazwa, USLUGI } from '@/lib/status/uslugi'
import type { AwariaIt } from './model'
import { trwanieAwarii } from './odprawa'

/** Co telefon już wie: numery trwających awarii i najwyższy widziany numer zgłoszenia. */
export interface StanAlarmu {
  otwarte: number[]
  ostatni: number
}

/** Pierwsze uruchomienie (`null`) ogłasza tylko to, co nie działa teraz, bez historii. */
export function zlozAlarm(stan: StanAlarmu | null, awarie: AwariaIt[]): { stan: StanAlarmu; powiadomienia: TrescPowiadomienia[] } {
  const znane = new Set(USLUGI.map((u) => u.id))
  const nasze = awarie.filter((a) => znane.has(a.projekt)).sort((a, b) => a.nr - b.nr)
  const ogloszone = new Set(stan?.otwarte)
  const ostatni = Math.max(stan?.ostatni ?? 0, ...nasze.map((a) => a.nr))
  const powiadomienia = nasze.flatMap((a): TrescPowiadomienia[] => {
    // Jeden tag na stronę: „znowu działa” zastępuje na telefonie „nie działa”.
    const wspolne = { link: '/it', ile: 0, tag: `awaria-${a.projekt}` }
    const nazwa = krotkaNazwa(a.projekt)
    if (a.do === null) return ogloszone.has(a.nr) ? [] : [{ ...wspolne, tytul: `Nie działa: ${nazwa}`, tresc: 'Strażnik nie dostał odpowiedzi w trzech próbach.' }]
    // Padła i wróciła między sprawdzeniami - tak dowiadujemy się o awarii samego D.E.C.K.
    const przegapiona = stan !== null && a.nr > stan.ostatni
    if (!ogloszone.has(a.nr) && !przegapiona) return []
    const trwanie = trwanieAwarii(a)
    return [{ ...wspolne, tytul: `Znowu działa: ${nazwa}`, tresc: `Strona ${trwanie}.` }]
  })
  return { stan: { otwarte: nasze.filter((a) => a.do === null).map((a) => a.nr), ostatni }, powiadomienia }
}
