import { describe, it, expect } from 'vitest'
import type { PozycjaNaDzis } from './lista'
import { nowaDecyzja, sprawdzDecyzje, widoczne, zbieramDecyzje, type Decyzja } from './decyzje'

const DZIEN = 86_400_000
const TERAZ = Date.UTC(2026, 11, 25, 9)
const poz = (id: string) => ({ id, obszar: 'orbita', pilnosc: 'dzis', tytul: id, link: '/' }) as PozycjaNaDzis

describe('decyzje', () => {
  it('zrobione znika na 30 dni, odłożone wraca w podanym dniu', () => {
    const d: Decyzja[] = [
      { id: 'a', rodzaj: 'zrobione', kiedy: TERAZ, doDnia: null },
      { id: 'b', rodzaj: 'odlozone', kiedy: TERAZ, doDnia: '2026-12-28' },
    ]
    const ids = (t: number) => widoczne([poz('a'), poz('b'), poz('c')], d, t).map((p) => p.id)
    expect(ids(TERAZ)).toEqual(['c'])
    expect(ids(TERAZ + 3 * DZIEN)).toEqual(['b', 'c'])
    expect(ids(TERAZ + 31 * DZIEN)).toEqual(['a', 'b', 'c'])
  })

  it('odłożenie o dni liczy dzień w Warszawie', () => {
    // 23:30 UTC 25 grudnia to już 26 grudnia w Warszawie.
    expect(nowaDecyzja('a', 'odloz', 1, Date.UTC(2026, 11, 25, 23, 30))).toEqual({ id: 'a', rodzaj: 'odlozone', kiedy: expect.any(Number), doDnia: '2026-12-27' })
  })

  it('nowa decyzja zastępuje starą, cofnięcie usuwa, bardzo stare wypadają', () => {
    const stare: Decyzja[] = [
      { id: 'a', rodzaj: 'odlozone', kiedy: TERAZ, doDnia: '2026-12-28' },
      { id: 'x', rodzaj: 'zrobione', kiedy: TERAZ - 61 * DZIEN, doDnia: null },
    ]
    expect(zbieramDecyzje(stare, 'a', nowaDecyzja('a', 'zrobione', 0, TERAZ), TERAZ)).toEqual([{ id: 'a', rodzaj: 'zrobione', kiedy: TERAZ, doDnia: null }])
    expect(zbieramDecyzje(stare, 'a', null, TERAZ)).toEqual([])
  })

  it('sprawdza treść żądania', () => {
    expect(sprawdzDecyzje({ id: 'a', akcja: 'zrobione' })).toEqual({ id: 'a', akcja: 'zrobione', dni: 0 })
    expect(sprawdzDecyzje({ id: 'a', akcja: 'odloz', dni: 7 })).toEqual({ id: 'a', akcja: 'odloz', dni: 7 })
    for (const zle of [null, {}, { id: '', akcja: 'zrobione' }, { id: 'a', akcja: 'x' }, { id: 'a', akcja: 'odloz' }, { id: 'a', akcja: 'odloz', dni: 400 }, { id: 'a'.repeat(401), akcja: 'cofnij' }]) {
      expect(sprawdzDecyzje(zle)).toBeNull()
    }
  })
})
