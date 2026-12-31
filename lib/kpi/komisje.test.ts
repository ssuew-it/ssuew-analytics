import { describe, expect, it } from 'vitest'
import type { KpiMetric } from '@/types'
import { obrazKomisji, opisZmiany, ostatnieLata, sredniaZebran, sumaWierszy } from './komisje'
import { serieZWierszy } from './serie'

const P = '2024/2025'
const T = '2025/2026'
const w = (kategoria: string, nazwa: string, okres: string, wartosc: number, created_at = '2026-01-01'): KpiMetric =>
  ({ id: `${kategoria}|${nazwa}|${okres}|${created_at}`, kategoria, nazwa, okres, wartosc, created_at })

describe('KPI komisji', () => {
  it('nie trafiają do ogólnych KPI - inaczej zalałyby podsumowania i alerty', () => {
    expect(serieZWierszy([w('Komisja HR', 'Zebranie: Listopad', T, 23), w('SKS', 'Listopad', T, 84)]).map((s) => s.kategoria)).toEqual(['SKS'])
  })

  it('układa komisje alfabetycznie i zostawia nowszy z dwóch wpisów', () => {
    const k = obrazKomisji([
      w('Komisja Promocja', 'Zebranie: Maj', T, 1), w('SKS', 'Maj', T, 1),
      w('Komisja HR', 'Zebranie: Maj', T, 5, '2026-02-01'), w('Komisja HR', 'Zebranie: Maj', T, 3),
    ])
    expect(k.map((x) => x.nazwa)).toEqual(['HR', 'Promocja'])
    expect(k[0].wartosc('Zebranie: Maj', T)?.wartosc).toBe(5)
    expect(k[0].wartosc('Zebranie: Maj', P)).toBeUndefined()
  })

  it('średnią z zebrań porównuje tylko w miesiącach, które są w obu latach', () => {
    const [k] = obrazKomisji([
      w('Komisja HR', 'Zebranie: Październik', P, 6), w('Komisja HR', 'Zebranie: Październik', T, 10),
      w('Komisja HR', 'Zebranie: Luty', P, 100),
      w('Komisja HR', 'Zebranie: Maj', P, 8), w('Komisja HR', 'Zebranie: Maj', T, 14),
    ])
    expect(sredniaZebran(k, P, T)).toEqual({ przed: 7, teraz: 12, miesiace: 2 })
  })

  it('bez wspólnego miesiąca pokazuje sam bieżący rok', () => {
    const [k] = obrazKomisji([w('Komisja HR', 'Zebranie: Maj', T, 14)])
    expect(sredniaZebran(k, P, T)).toEqual({ przed: null, teraz: 14, miesiace: 0 })
  })

  it('sumuje zgłoszenia tylko z projektów znanych w obu latach', () => {
    const [k] = obrazKomisji([
      w('Komisja KZ', 'Team: Bal', P, 5), w('Komisja KZ', 'Team: Bal', T, 5), w('Komisja KZ', 'Team: LWK', P, 2),
      w('Komisja KZ', 'Zarząd: Bal', P, 0), w('Komisja KZ', 'Zarząd: Bal', T, 1),
    ])
    expect(sumaWierszy(k, ['Team: ', 'Zarząd: '], P, T)).toEqual({ przed: 5, teraz: 6 })
    expect(sumaWierszy(k, ['Przyjęci: '], P, T)).toEqual({ przed: null, teraz: null })
  })

  it('dopiero zaczęty rok nie zastępuje pełnego', () => {
    const rok = (okres: string, ile: number) => Array.from({ length: ile }, (_, i) => w('Komisja HR', `Team: ${i}`, okres, 1))
    expect(ostatnieLata(obrazKomisji([...rok(P, 8), ...rok(T, 8), ...rok('2026/2027', 1)]))).toEqual({ przed: P, teraz: T })
    expect(ostatnieLata(obrazKomisji([...rok(T, 8), ...rok('2026/2027', 2)]))).toEqual({ przed: T, teraz: '2026/2027' })
    expect(ostatnieLata([])).toBeNull()
  })

  it('przy małych liczbach podaje różnicę, nie procent', () => {
    expect(opisZmiany(1, 3)).toBe('+2')
    expect(opisZmiany(3, 1)).toBe('-2')
    expect(opisZmiany(20, 25)).toBe('+25%')
    expect(opisZmiany(4, 4)).toBe('bez zmian')
    expect(opisZmiany(null, 4)).toBe('')
  })
})
