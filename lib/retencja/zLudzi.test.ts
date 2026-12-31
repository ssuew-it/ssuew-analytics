import { describe, expect, it } from 'vitest'
import type { Czlonek, Kohorta, Rekrutacja } from '@/types'
import { kohortyZLudzi, policzKohorte, semestryOsoby, swiezeEdycje } from './zLudzi'

const GRUDZIEN = { rok: 2026, miesiac: 12, dzien: 31 }
let nr = 0
const os = (kohorta_edycja: string, aktywnosc: number[], status: Czlonek['status'] = 'aktywny'): Czlonek =>
  ({ id: String(++nr), kohorta_edycja, imie_nazwisko: `Osoba ${nr}`, status, aktywnosc, created_at: '' })
const rekr = (edycja: string, przyjeci: number): Rekrutacja =>
  ({ id: edycja, edycja, sezon: edycja[0] === 'J' ? 'jesien' : 'wiosna', rok: 2000 + Number(edycja.slice(2)), zgloszenia: 100, przyjeci, created_at: '' })
const wiersz = (edycja: string, n: number): Kohorta =>
  ({ id: `k-${edycja}`, edycja, sezon: edycja[0] === 'J' ? 'jesien' : 'wiosna', rok: 2000 + Number(edycja.slice(2)), n_czlonkow: n, avg_retention_sem: 3, max_retention_sem: 4, in_progress: false, created_at: '' })

describe('semestryOsoby', () => {
  it('dolicza semestr rekrutacji, a wspierania nie liczy jako aktywności', () => {
    expect(semestryOsoby(os("J'24", [1, 1, 1, 2], 'wspierający'))).toBe(4)
  })
  it('kto odpadł od razu, nie ma ani jednego', () => {
    expect(semestryOsoby(os("J'24", [0, 0, 0, 0], 'nieaktywny'))).toBe(0)
  })
  it('o odpadnięciu decyduje sam status, a nie zostawiona kratka', () => {
    expect(semestryOsoby(os("J'24", [1, 0], 'nieaktywny'))).toBe(0)
  })
  it('zawieszony od początku został przyjęty, więc ma semestr rekrutacji', () => {
    expect(semestryOsoby(os("W'24", [0], 'zawieszone'))).toBe(1)
  })
})

describe('policzKohorte', () => {
  it('odpadłych od razu pokazuje osobno i nie wlicza do średniej', () => {
    const w = policzKohorte([os("J'24", [1, 1, 1, 1]), os("J'24", [1, 0, 0, 0], 'alumn'), os("J'24", [0, 0, 0, 0], 'nieaktywny')], 'jesien', 2024, GRUDZIEN)!
    expect(w).toMatchObject({ n_czlonkow: 2, odpadli: 1, avg_retention_sem: 3.5, max_retention_sem: 5 })
    // Po t semestrach, razem z semestrem rekrutacji.
    expect(w.survival).toEqual([100, 100, 100, 50, 50, 50])
  })
  it('przyjęci, których nie ma na liście, to odpadli od razu', () => {
    expect(policzKohorte(Array.from({ length: 36 }, () => os("J'25", [1, 1, 0, 0])), 'jesien', 2025, GRUDZIEN, 45)).toMatchObject({ n_czlonkow: 36, odpadli: 9, spozaListy: 9 })
  })
  it('przyszłych semestrów nie pokazuje jako odejścia', () => {
    expect(policzKohorte([os("J'25", [1, 1, 0, 0])], 'jesien', 2025, GRUDZIEN)!.survival).toEqual([100, 100, 100, 100])
  })
  it('w toku, póki działa więcej niż co piąta osoba', () => {
    const stare = [os("J'22", [1, 1]), ...Array.from({ length: 9 }, () => os("J'22", [1, 0], 'alumn'))]
    expect(policzKohorte(stare, 'jesien', 2022, GRUDZIEN)!.in_progress).toBe(false)
    expect(policzKohorte([os("J'25", [1, 1])], 'jesien', 2025, GRUDZIEN)!.in_progress).toBe(true)
  })
  it('bez ani jednej osoby, która została, nie ma czego liczyć', () => {
    expect(policzKohorte([os("J'24", [0], 'nieaktywny')], 'jesien', 2024, GRUDZIEN)).toBeNull()
  })
})

describe('okres próbny', () => {
  const lista = [...Array.from({ length: 3 }, () => os("J'26", [])), os("J'26", [], 'nieaktywny')]
  it('w semestrze rekrutacji edycja nie udaje, że nikt nie odpadł', () => {
    expect(kohortyZLudzi([], lista, [rekr("J'26", 4)], GRUDZIEN)).toEqual([])
  })
  it('trwa, dopóki ktoś nie oznaczy, kto został', () => {
    const MARZEC = { rok: 2027, miesiac: 3, dzien: 5 }
    expect(kohortyZLudzi([], lista, [rekr("J'26", 4)], MARZEC)).toEqual([])
    const po = lista.map((c) => (c.status === 'aktywny' ? { ...c, aktywnosc: [1] } : c))
    expect(kohortyZLudzi([], po, [rekr("J'26", 4)], MARZEC)).toMatchObject([{ n_czlonkow: 3, odpadli: 1, avg_retention_sem: 2, survival: [100, 100, 100] }])
  })
  it('nowy semestr bez oznaczeń nie wygląda jak odejście całej edycji', () => {
    expect(policzKohorte([os("J'25", [1, 1])], 'jesien', 2025, { rok: 2027, miesiac: 3, dzien: 5 })!.survival).toEqual([100, 100, 100, 100])
  })
})

describe('swiezeEdycje', () => {
  it('to rekrutacje sprzed najwyżej semestru, bez policzonej kohorty', () => {
    const rekrutacje = [rekr("J'20", 30), rekr("W'26", 11), rekr("J'26", 44)]
    expect(swiezeEdycje(rekrutacje, [], GRUDZIEN).map((r) => r.edycja)).toEqual(["W'26", "J'26"])
    expect(swiezeEdycje(rekrutacje, [{ edycja: "W'26" }] as never, GRUDZIEN).map((r) => r.edycja)).toEqual(["J'26"])
  })
})

describe('kohortyZLudzi', () => {
  it('lista osób zastępuje wpisane liczby, a wiersz zachowuje id', () => {
    const [k] = kohortyZLudzi([wiersz("J'24", 38)], [os("J'24", [1, 1, 1, 1])], [], GRUDZIEN)
    expect(k).toMatchObject({ id: "k-J'24", n_czlonkow: 1, avg_retention_sem: 5, zLudzi: true })
  })
  it('kohorta bez osób zostaje taka, jak wpisano', () => {
    const w = wiersz("J'21", 20)
    expect(kohortyZLudzi([w], [], [], GRUDZIEN)).toEqual([w])
  })
  it('edycja znana tylko z listy osób też się pojawia', () => {
    expect(kohortyZLudzi([], [os("W'26", [1])], [], GRUDZIEN)).toMatchObject([{ edycja: "W'26", sezon: 'wiosna', rok: 2026, n_czlonkow: 1 }])
  })
  it('dopiero zaczęta lista nie udaje, że reszta odpadła', () => {
    expect(kohortyZLudzi([], [os("J'26", [])], [rekr("J'26", 44)], GRUDZIEN)).toEqual([])
    const w = wiersz("J'26", 44)
    expect(kohortyZLudzi([w], [os("J'26", [])], [rekr("J'26", 44)], GRUDZIEN)).toEqual([w])
  })
})
