import { describe, it, expect } from 'vitest'
import { semestrySiatki } from './semestrySiatki'

const etykiety = (...a: Parameters<typeof semestrySiatki>) => semestrySiatki(...a).map((s) => s.label)

describe('semestrySiatki', () => {
  it('kończy się na semestrze następnym po bieżącym', () => {
    expect(etykiety('jesien', 2024, { rok: 2026, miesiac: 12, dzien: 25 }, 0)).toEqual(["W'25", "J'25", "W'26", "J'26", "W'27"])
    expect(etykiety('wiosna', 2026, { rok: 2027, miesiac: 4, dzien: 1 }, 0)).toEqual(["J'26", "W'27", "J'27"])
    expect(etykiety('wiosna', 2026, { rok: 2027, miesiac: 1, dzien: 10 }, 0)).toEqual(["J'26", "W'27"])
  })
  it('nie chowa semestrów, które mają już zapisaną aktywność', () => {
    expect(etykiety('wiosna', 2026, { rok: 2026, miesiac: 12, dzien: 1 }, 4)).toHaveLength(4)
  })
  it('kohorta z przyszłości ma chociaż jedną kolumnę', () => {
    expect(etykiety('jesien', 2027, { rok: 2026, miesiac: 12, dzien: 1 }, 0)).toEqual(["W'28"])
  })
})
