import { najblizszeWydarzenia } from '@/lib/asystent/fakty'
import { opisMiejsca } from '@/lib/planer/opis'
import { poczatek, porownajDaty, przesunDate, type Data } from '@/lib/planer/trwanie'
import type { Wydarzenie } from '@/lib/planer/typy'

const DNI = 7

export interface MojTydzien {
  /** Osoba ze Składu rozpoznana po podpisie; `null` - widać tylko wydarzenia wspólne. */
  osoba: string | null
  podpis: string
  pozycje: { id: string; kiedy: string; tytul: string; miejsce: string | null; wspolne: boolean }[]
}

/** „Jan - telefon” to Jan, „Janina” już nie. Gdy pasuje więcej niż jedna osoba, nie zgadujemy. */
export function mojaOsoba(podpis: string, sklad: string[]): string | null {
  const p = podpis.trim().toLocaleLowerCase('pl')
  const dokladna = sklad.find((o) => o.toLocaleLowerCase('pl') === p)
  if (dokladna) return dokladna
  const pasujace = sklad.filter((o) => o && p.startsWith(o.toLocaleLowerCase('pl')) && !/^[\p{L}\d.@]/u.test(p.slice(o.length)))
  return pasujace.length === 1 ? pasujace[0] : null
}

/** Dziś i sześć kolejnych dni: wydarzenia osoby i te dla wszystkich. */
export function mojTydzien(wydarzenia: Wydarzenie[], podpis: string, sklad: string[], dzis: Data): MojTydzien {
  const osoba = mojaOsoba(podpis, sklad)
  const ostatni = przesunDate(dzis, DNI - 1)
  const moje = wydarzenia.filter((w) => porownajDaty(poczatek(w), ostatni) <= 0 && (w.osoby.includes('wszyscy') || (osoba !== null && w.osoby.includes(osoba))))
  const poId = new Map(moje.map((w) => [w.id, w]))
  return {
    osoba,
    podpis,
    pozycje: najblizszeWydarzenia(moje, dzis, moje.length).map((x) => {
      const w = poId.get(x.id)!
      return { ...x, miejsce: opisMiejsca(w), wspolne: w.osoby.includes('wszyscy') }
    }),
  }
}
