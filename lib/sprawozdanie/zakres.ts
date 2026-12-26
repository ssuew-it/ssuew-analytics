import { dzisWarszawa } from '@/lib/czas'
import { biezacySemestr, opisSemestru, semestryDoWyboru, type TypSemestru } from '@/lib/planer/semestry'
import { porownajDaty, type Data } from '@/lib/planer/trwanie'
import type { Semestr } from '@/lib/planer/typy'

/** Okres sprawozdania: semestr (`2026Z`, `2026L`) albo cały rok akademicki (`2026`). */
export interface Zakres {
  id: string
  nazwa: string
  /** Rok akademicki w zapisie Analityki, np. `2026/2027`. */
  okres: string
  semestry: Semestr[]
  od: Data
  do: Data
  /** Okres jeszcze trwa - liczby są „dotąd”. */
  trwa: boolean
}

const ostatniDzien = (rok: number, miesiac: number) => new Date(Date.UTC(rok, miesiac, 0)).getUTCDate()

export function opisZakresu(id: string, teraz: Date): Zakres | null {
  const x = /^(\d{4})([ZL])?$/.exec(id)
  if (!x) return null
  const rok = Number(x[1])
  const semestry = x[2] ? [opisSemestru(rok, x[2] as TypSemestru)] : [opisSemestru(rok, 'Z'), opisSemestru(rok, 'L')]
  const miesiace = semestry.flatMap((s) => s.miesiace)
  const [a, b] = [miesiace[0], miesiace[miesiace.length - 1]]
  const koniec = { rok: b.y, miesiac: b.m, dzien: ostatniDzien(b.y, b.m) }
  return {
    id,
    nazwa: x[2] ? semestry[0].nazwa.replace(/^(\S+)/, (s) => `Semestr ${s.toLowerCase()}`) : `Rok akademicki ${rok}/${rok + 1}`,
    okres: `${rok}/${rok + 1}`,
    semestry,
    od: { rok: a.y, miesiac: a.m, dzien: 1 },
    do: koniec,
    trwa: porownajDaty(dzisWarszawa(teraz), koniec) <= 0,
  }
}

/** Lata i semestry, które już się zaczęły - od najnowszych. */
export function zakresyDoWyboru(teraz: Date): Zakres[] {
  const dzis = dzisWarszawa(teraz)
  const semestry = semestryDoWyboru(teraz).map((s) => opisZakresu(s.id, teraz)!)
  const lata = [...new Set(semestry.map((s) => s.id.slice(0, 4)))].map((r) => opisZakresu(r, teraz)!)
  return [...lata, ...semestry].filter((z) => porownajDaty(z.od, dzis) <= 0).sort((a, b) => b.id.slice(0, 4).localeCompare(a.id.slice(0, 4)) || a.id.length - b.id.length || b.id.localeCompare(a.id) * -1)
}

/** Z adresu `?zakres=`; nieznany - bieżący rok akademicki. */
export function wybranyZakres(id: unknown, teraz: Date): Zakres {
  return zakresyDoWyboru(teraz).find((z) => z.id === id) ?? opisZakresu(biezacySemestr(teraz).id.slice(0, 4), teraz)!
}
