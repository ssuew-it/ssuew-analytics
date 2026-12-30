import { kolizjeWMiesiacu } from './kolizje'
import { koniec, naIso, poczatek, porownajDaty, przesunDate, type Data } from './trwanie'
import type { Wydarzenie } from './typy'

/** Jeden tydzień paska „puls semestru”. */
export interface TydzienPulsu {
  /** Poniedziałek i niedziela, "RRRR-MM-DD". */
  od: string
  do: string
  ile: number
  /** Dni z pewną kolizją osób albo sal, od dziś - tej z wczoraj nikt już nie naprawi. */
  kolizje: number
}

/** Mniej więcej kwartał: tyle wystarcza, żeby zobaczyć spiętrzenie, a pasek mieści się na telefonie. */
const TYGODNI = 12

export function pulsSemestru(wydarzenia: Wydarzenie[], dzis: Data): TydzienPulsu[] {
  const odPoniedzialku = (new Date(Date.UTC(dzis.rok, dzis.miesiac - 1, dzis.dzien)).getUTCDay() + 6) % 7
  const start = przesunDate(dzis, -odPoniedzialku)
  const kolizje = new Map<string, Set<number>>()
  const kolizja = (d: Data) => {
    const klucz = `${d.rok}-${d.miesiac}`
    let dni = kolizje.get(klucz)
    if (!dni) {
      dni = new Set([...kolizjeWMiesiacu(wydarzenia, { m: d.miesiac, y: d.rok })].filter(([, k]) => k.sale.length > 0 || k.osoby.some((o) => o.twarda)).map(([dzien]) => dzien))
      kolizje.set(klucz, dni)
    }
    return dni.has(d.dzien)
  }
  return Array.from({ length: TYGODNI }, (_, t) => {
    const dni = Array.from({ length: 7 }, (_, i) => przesunDate(start, t * 7 + i))
    return {
      od: naIso(dni[0]),
      do: naIso(dni[6]),
      ile: wydarzenia.filter((w) => porownajDaty(koniec(w), dni[0]) >= 0 && porownajDaty(poczatek(w), dni[6]) <= 0).length,
      kolizje: dni.filter((d) => porownajDaty(d, dzis) >= 0 && kolizja(d)).length,
    }
  })
}
