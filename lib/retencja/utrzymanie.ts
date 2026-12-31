import type { Kohorta, Utrzymani } from '@/types'

/** Próg alarmowy retencji po roku, ten sam co w Strategiach Samorządu. */
export const PROG_ALARMOWY = 60
/** Cel retencji po roku; poniżej niego wynik wymaga uwagi. */
export const CEL_PO_ROKU = 70
/** Ile wcześniejszych naborów jesiennych składa się na punkt odniesienia. */
const NABORY_ODNIESIENIA = 3

export type Etap = 'poRoku' | 'piatySemestr'

/** Sami aktywni od wszystkich przyjętych, razem z tymi, którzy odpadli od razu. */
export const procentAktywnych = (u: Utrzymani) => (u.przyjeci ? Math.round((100 * u.aktywni) / u.przyjeci) : 0)

const poEdycji = (a: Kohorta, b: Kohorta) => a.rok - b.rok || (a.sezon === b.sezon ? 0 : a.sezon === 'wiosna' ? -1 : 1)

/** Nabory razem: osoby do osób, a nie średnia z procentów, bo wiosenne są kilka razy mniejsze. */
export function sumaEtapu(kohorty: Kohorta[], etap: Etap): (Utrzymani & { od: string; do: string }) | null {
  const znane = kohorty.filter((k) => k[etap]).sort(poEdycji)
  if (!znane.length) return null
  const suma = (pole: keyof Utrzymani) => znane.reduce((s, k) => s + k[etap]![pole], 0)
  return { przyjeci: suma('przyjeci'), aktywni: suma('aktywni'), wspierajacy: suma('wspierajacy'), od: znane[0].edycja, do: znane.at(-1)!.edycja }
}

/** Główna liczba Strategii: ostatni nabór jesienny po roku na tle trzech wcześniejszych. */
export function retencjaPoRoku(kohorty: Kohorta[]) {
  const jesienne = kohorty.filter((k) => k.sezon === 'jesien' && k.poRoku).sort(poEdycji)
  const ostatnia = jesienne.at(-1)
  if (!ostatnia) return null
  return {
    edycja: ostatnia.edycja,
    ostatni: ostatnia.poRoku!,
    wczesniej: sumaEtapu(jesienne.slice(-1 - NABORY_ODNIESIENIA, -1), 'poRoku'),
  }
}
