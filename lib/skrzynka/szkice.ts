import { bezOgonkow } from './klasyfikacja'
import type { OsobaZespolu, Sprawa } from './typy'

/**
 * Kogo dopisać w DW szkicu: osoba już przypisana, potem ta, której obszar
 * pada w temacie, na końcu ta od kategorii. Kilka pasujących osób to brak
 * podpowiedzi - lepiej wybrać samemu niż wysłać do niewłaściwej.
 */
export function podpowiedzDW(s: Pick<Sprawa, 'przypisana' | 'temat' | 'kategoria'>, zespol: OsobaZespolu[]): { imie: string; adres: string } | null {
  const temat = bezOgonkow(s.temat)
  const jedna = (l: OsobaZespolu[]) => (l.length === 1 ? l[0] : null)
  const o =
    zespol.find((x) => x.imie === s.przypisana) ??
    jedna(zespol.filter((x) => x.obszary.some((ob) => ob.trim() !== '' && temat.includes(bezOgonkow(ob.trim()))))) ??
    jedna(zespol.filter((x) => x.kategorie.includes(s.kategoria)))
  return o?.adresy[0] ? { imie: o.imie, adres: o.adresy[0] } : null
}
