import { describe, expect, it } from 'vitest'
import { pulsSemestru } from './puls'
import type { Wydarzenie } from './typy'

const w = (id: string, miesiac: number, dzien: number, n: Partial<Wydarzenie> = {}): Wydarzenie => ({
  id, tytul: id, kategoria: 'SSUEW', rok: 2027, miesiac, dzien, dni: 1, calyDzien: false, godzina: '18:00', godzinaDo: '20:00', budynek: null, sala: null, osoby: ['Ola'], dzienWolny: false, ...n,
})
// Środa.
const DZIS = { rok: 2026, miesiac: 12, dzien: 30 }

describe('pulsSemestru', () => {
  it('12 tygodni od poniedziałku tego tygodnia; wydarzenie przez dwa tygodnie liczy się w obu', () => {
    const p = pulsSemestru([w('a', 1, 2), w('b', 1, 9, { dni: 3 }), w('stare', 12, 1, { rok: 2026 })], DZIS)
    expect(p).toHaveLength(12)
    expect(p[0]).toEqual({ od: '2026-12-28', do: '2027-01-03', ile: 1, kolizje: 0 })
    expect(p.slice(1, 4).map((t) => t.ile)).toEqual([1, 1, 0])
  })
  it('kolizja zaznacza tydzień, ale miniona i niepewna nie', () => {
    const para = (m: number, d: number, n: Partial<Wydarzenie> = {}) => [w(`x${m}${d}`, m, d, n), w(`y${m}${d}`, m, d, n)]
    const p = pulsSemestru([...para(12, 28, { rok: 2026 }), ...para(1, 5), ...para(1, 13, { godzina: null, godzinaDo: null })], DZIS)
    expect(p.slice(0, 3).map((t) => t.kolizje)).toEqual([0, 1, 0])
  })
})
