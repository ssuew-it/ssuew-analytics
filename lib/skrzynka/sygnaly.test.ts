import { expect, it } from 'vitest'
import { PUSTE_POLA_SPRAWY } from './domyslne'
import { sygnaly } from './sygnaly'
import type { Sprawa } from './typy'

const D = (d: number, g = 10) => Date.UTC(2026, 11, d, g)
const TERAZ = D(17)
const S = (id: string, n: Partial<Sprawa> = {}): Sprawa => ({
  ...PUSTE_POLA_SPRAWY, id, temat: id, status: 'do-odpowiedzi', oczekujeOd: null, nowa: false, kontakt: null, organizacja: null,
  ostatnia: { kiedy: D(16), kierunek: 'oni', fragment: '' }, wiadomosci: 1, przypisana: null, kategoriaGmail: null, zmieniono: 1, ...n,
})

it('uczelnia od następnego dnia, cisza po przekazaniu, zwroty i sprawy do dopytania', () => {
  const s = sygnaly(
    [
      S('uczelnia-wczoraj', { kategoria: 'uczelnia', oczekujeOd: D(16) }),
      S('uczelnia-dzis', { kategoria: 'uczelnia', oczekujeOd: D(17, 8) }),
      S('uczelnia-po-terminie', { kategoria: 'uczelnia', oczekujeOd: D(1) }),
      S('student', { kategoria: 'studenci', oczekujeOd: D(16) }),
      S('cisza', { status: 'w-toku', przekazanie: { osoba: 'Anna', od: D(9) } }),
      S('swieze', { status: 'w-toku', przekazanie: { osoba: 'Anna', od: D(15) } }),
      S('zwrot', { kategoria: 'blad-doreczenia', status: 'do-przejrzenia' }),
      S('zwrot-zamkniety', { kategoria: 'blad-doreczenia', status: 'zalatwiona' }),
      S('czeka', { kategoria: 'promocja', status: 'czeka-na-nich', ostatnia: { kiedy: D(8), kierunek: 'my', fragment: '' } }),
      S('czeka-krotko', { kategoria: 'promocja', status: 'czeka-na-nich' }),
    ],
    TERAZ,
  )
  expect(s.uczelnia.map((x) => x.id)).toEqual(['uczelnia-wczoraj'])
  expect(s.przekazane).toEqual([{ id: 'cisza', temat: 'cisza', od: D(9), osoba: 'Anna', dni: 6 }])
  expect(s.zwroty.map((x) => x.id)).toEqual(['zwrot'])
  expect(s.dopytac).toBe(1)
})
