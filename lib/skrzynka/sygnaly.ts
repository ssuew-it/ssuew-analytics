import { dniRobocze } from './roboczy'
import { poTerminie } from './statusy'
import { KATEGORIE_SPRAW, type Sprawa } from './typy'

/** Po tylu dniach roboczych ciszy osoba z DW dostaje przypomnienie. */
export const DNI_CISZY = 5
const TYDZIEN_MS = 7 * 86_400_000

export interface SygnalSprawy {
  id: string
  temat: string
  /** Od kiedy trwa - z niej wynika identyfikator na liście „Na dziś”. */
  od: number
}

/** Rzeczy, które nie są jeszcze po terminie, a bez przypomnienia łatwo je przegapić. */
export interface SygnalySkrzynki {
  /** Uczelnia czeka od poprzedniego dnia roboczego - odpisujemy jej szybciej niż pozostałym. */
  uczelnia: SygnalSprawy[]
  /** Osoba z DW nie odezwała się w wątku. */
  przekazane: (SygnalSprawy & { osoba: string; dni: number })[]
  /** Nasz mail nie doszedł. */
  zwroty: SygnalSprawy[]
  /** Ile spraw od ponad tygodnia czeka na odpowiedź drugiej strony. */
  dopytac: number
}

export function sygnaly(sprawy: Sprawa[], teraz: number): SygnalySkrzynki {
  const s = (x: Sprawa, od: number): SygnalSprawy => ({ id: x.id, temat: x.temat, od })
  return {
    uczelnia: sprawy.flatMap((x) =>
      x.kategoria === 'uczelnia' && x.status === 'do-odpowiedzi' && x.oczekujeOd !== null && !poTerminie(x.oczekujeOd, teraz) && dniRobocze(x.oczekujeOd, teraz) >= 1
        ? [s(x, x.oczekujeOd)]
        : [],
    ),
    przekazane: sprawy.flatMap((x) => {
      if (x.status !== 'w-toku' || !x.przekazanie) return []
      const dni = dniRobocze(x.przekazanie.od, teraz)
      return dni >= DNI_CISZY ? [{ ...s(x, x.przekazanie.od), osoba: x.przekazanie.osoba, dni }] : []
    }),
    zwroty: sprawy.flatMap((x) =>
      x.kategoria === 'blad-doreczenia' && (x.status === 'do-odpowiedzi' || x.status === 'do-przejrzenia') && x.ostatnia.kiedy > teraz - TYDZIEN_MS
        ? [s(x, x.ostatnia.kiedy)]
        : [],
    ),
    dopytac: sprawy.filter((x) => x.status === 'czeka-na-nich' && KATEGORIE_SPRAW.includes(x.kategoria) && x.ostatnia.kiedy < teraz - TYDZIEN_MS).length,
  }
}
