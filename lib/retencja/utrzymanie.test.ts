import { describe, expect, it } from 'vitest'
import type { Czlonek, Kohorta, Rekrutacja } from '@/types'
import { procentAktywnych, retencjaPoRoku, sumaEtapu } from './utrzymanie'
import { kohortyZLudzi } from './zLudzi'

const GRUDZIEN = { rok: 2026, miesiac: 12, dzien: 31 }
let nr = 0
/** `ile` osób z tą samą siatką. */
const os = (kohorta_edycja: string, ile: number, aktywnosc: number[], status: Czlonek['status'] = 'alumn'): Czlonek[] =>
  Array.from({ length: ile }, () => ({ id: String(++nr), kohorta_edycja, imie_nazwisko: `Osoba ${nr}`, status, aktywnosc, created_at: '' }))
const J25: Rekrutacja = { id: 'r', edycja: "J'25", sezon: 'jesien', rok: 2025, zgloszenia: 138, przyjeci: 45, created_at: '' }

/** Prawdziwe liczebności naborów jesiennych - z nich Samorząd policzył cele w Strategiach. */
const LUDZIE = [
  ...os("J'22", 28, [1, 1]), ...os("J'22", 1, [1, 2]), ...os("J'22", 4, [1, 0]), ...os("J'22", 5, [0], 'nieaktywny'),
  ...os("J'23", 29, [1, 1]), ...os("J'23", 6, [1, 0]), ...os("J'23", 3, [0], 'nieaktywny'),
  ...os("J'24", 13, [1, 1, 1, 2], 'wspierający'), ...os("J'24", 5, [1, 1, 1, 1], 'aktywny'), ...os("J'24", 6, [1, 1, 1, 0]), ...os("J'24", 6, [1, 0]), ...os("J'24", 8, [0], 'nieaktywny'),
  ...os("J'25", 34, [1, 1], 'aktywny'), ...os("J'25", 2, [1, 0]),
]
const KOHORTY = kohortyZLudzi([], LUDZIE, [J25], GRUDZIEN)
const kohorta = (e: string) => KOHORTY.find((k) => k.edycja === e)!

describe('utrzymanie od wszystkich przyjętych', () => {
  it('dzieli przez przyjętych razem z odpadłymi od razu, także spoza listy', () => {
    expect(kohorta("J'25").poRoku).toEqual({ przyjeci: 45, aktywni: 34, wspierajacy: 0 })
    expect(procentAktywnych(kohorta("J'25").poRoku!)).toBe(76)
    expect(kohorta("J'24").poRoku).toEqual({ przyjeci: 38, aktywni: 24, wspierajacy: 0 })
  })
  it('wspierających pokazuje osobno, nie dolicza do aktywnych', () => {
    expect(kohorta("J'22").poRoku).toEqual({ przyjeci: 38, aktywni: 28, wspierajacy: 1 })
    expect(kohorta("J'24").piatySemestr).toEqual({ przyjeci: 38, aktywni: 5, wspierajacy: 13 })
  })
  it('etapu, który jeszcze nie minął, nie udaje zerem', () => {
    expect(kohorta("J'25").piatySemestr).toBeUndefined()
    const [w26] = kohortyZLudzi([], os("W'26", 11, [1], 'aktywny'), [], GRUDZIEN)
    expect(w26.poRoku).toBeUndefined()
  })
  it('odpadły od razu nie liczy się jako aktywny, nawet z zostawioną kratką', () => {
    const [k] = kohortyZLudzi([], [...os("J'25", 1, [1, 1], 'aktywny'), ...os("J'25", 1, [1, 1], 'nieaktywny')], [], GRUDZIEN)
    expect(k.poRoku).toEqual({ przyjeci: 2, aktywni: 1, wspierajacy: 0 })
  })
})

describe('retencjaPoRoku', () => {
  it('daje te same liczby co Strategie: 76% ostatniego naboru i 71% trzech wcześniejszych', () => {
    const r = retencjaPoRoku(KOHORTY)!
    expect(r.edycja).toBe("J'25")
    expect(procentAktywnych(r.ostatni)).toBe(76)
    expect(r.wczesniej).toMatchObject({ od: "J'22", do: "J'24", przyjeci: 114, aktywni: 81, wspierajacy: 1 })
    expect(procentAktywnych(r.wczesniej!)).toBe(71)
  })
  it('patrzy na trzy nabory przed ostatnim, a wiosenne pomija', () => {
    const k = (edycja: string, rok: number, sezon: Kohorta['sezon'], aktywni: number) =>
      ({ edycja, rok, sezon, poRoku: { przyjeci: 10, aktywni, wspierajacy: 0 } }) as Kohorta
    const r = retencjaPoRoku([k("J'33", 2033, 'jesien', 9), k("J'29", 2029, 'jesien', 0), k("J'30", 2030, 'jesien', 5), k("J'31", 2031, 'jesien', 5), k("J'32", 2032, 'jesien', 5), k("W'34", 2034, 'wiosna', 1)])!
    expect(r).toMatchObject({ edycja: "J'33", wczesniej: { od: "J'30", do: "J'32", aktywni: 15, przyjeci: 30 } })
  })
  it('bez policzonego naboru jesiennego nie ma wyniku', () => {
    expect(retencjaPoRoku([])).toBeNull()
    expect(sumaEtapu([], 'poRoku')).toBeNull()
  })
})
