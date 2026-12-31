import { describe, expect, it } from 'vitest'
import type { Czlonek, CzlonekStatus } from '@/types'
import { nieoznaczeni, zmianySemestru } from './nowySemestr'

const os = (id: string, kohorta_edycja: string, status: CzlonekStatus, aktywnosc: number[]): Czlonek => ({ id, kohorta_edycja, imie_nazwisko: id, status, aktywnosc, created_at: '' })
const KWIECIEN = { rok: 2027, miesiac: 4, dzien: 2 }

describe('nowy semestr', () => {
  const osoby = [
    os('dziala', "J'25", 'aktywny', [1, 1]),
    os('wspiera', "J'25", 'wspierający', [1, 2]),
    os('juz', "J'25", 'aktywny', [1, 1, 1]),
    os('alumn', "J'25", 'alumn', [1, 0]),
    os('zawieszona', "J'25", 'zawieszone', [1, 0]),
    os('odpadla', "J'25", 'nieaktywny', [0, 0]),
    os('nowa', "W'27", 'aktywny', []),
    os('jesienna', "J'26", 'aktywny', []),
  ]

  it('szuka działających bez oznaczenia, od najnowszej edycji', () => {
    const s = nieoznaczeni(osoby, KWIECIEN)
    expect(s.semestr).toBe("W'27")
    // „nowa” weszła w tym semestrze: siatka zaczyna się dopiero od następnego.
    expect(s.osoby.map((o) => o.id)).toEqual(['jesienna', 'dziala', 'wspiera'])
  })

  it('zostający dostają znak zgodny ze statusem, a ci, którzy odeszli, status alumna bez znaku', () => {
    expect(zmianySemestru(nieoznaczeni(osoby, KWIECIEN).osoby, new Set(['wspiera', 'jesienna']), KWIECIEN)).toEqual([
      { id: 'jesienna', aktywnosc: [1] },
      { id: 'dziala', status: 'alumn' },
      { id: 'wspiera', aktywnosc: [1, 2, 2] },
    ])
  })

  it('kto nie został po semestrze rekrutacji, odpadł od razu, a nie jest alumnem', () => {
    expect(zmianySemestru([os('jesienna', "J'26", 'aktywny', [])], new Set(), KWIECIEN)).toEqual([{ id: 'jesienna', status: 'nieaktywny' }])
  })

  it('nie rusza wcześniejszych ani późniejszych semestrów', () => {
    const o = os('a', "J'25", 'aktywny', [1, 0, 0, 1])
    expect(zmianySemestru([o], new Set(['a']), KWIECIEN)).toEqual([{ id: 'a', aktywnosc: [1, 0, 1, 1] }])
  })

  it('pominięty semestr zostaje pusty', () => {
    expect(zmianySemestru([os('a', "J'25", 'aktywny', [1])], new Set(['a']), KWIECIEN)).toEqual([{ id: 'a', aktywnosc: [1, 0, 1] }])
  })

  it('działa w każdej następnej kadencji', () => {
    for (let rok = 2027; rok < 2036; rok++) {
      const e = `J'${String(rok - 1).slice(2)}`
      expect(nieoznaczeni([os('a', e, 'aktywny', [1])], { rok, miesiac: 11, dzien: 1 })).toMatchObject({ semestr: `J'${String(rok).slice(2)}`, osoby: [{ id: 'a' }] })
      expect(nieoznaczeni([os('a', e, 'aktywny', [1])], { rok: rok + 1, miesiac: 1, dzien: 9 }).semestr).toBe(`J'${String(rok).slice(2)}`)
    }
  })
})
