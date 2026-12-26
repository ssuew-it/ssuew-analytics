import { describe, expect, it } from 'vitest'
import { zbierzBilans } from '@/lib/sprawozdanie/bilans'
import { kpi, projekt, puste, rekrutacja, wydarzenie } from '@/lib/sprawozdanie/przyklad'
import { opisZakresu } from '@/lib/sprawozdanie/zakres'
import { UJECIE_MS, ujecia } from './ujecia'

const PO = { rok: 2028, miesiac: 1, dzien: 1 }
const rok = opisZakresu('2026', new Date('2028-01-01'))!
const pelne = () => {
  const p = puste()
  p.arkusz = { ...p.arkusz, rekrutacje: [rekrutacja('jesien', 2026, 80, 31)], projekty: [projekt('Mały', 5), projekt('Gala', 340)], punkty: [kpi('Mikro', '2025/2026', 1), kpi('Mikro', '2026/2027', 4), kpi('Bieg', '2025/2026', 50), kpi('Bieg', '2026/2027', 75)] }
  p.wydarzenia = [wydarzenie({}), wydarzenie({ miesiac: 11 }), wydarzenie({ miesiac: 11, dzien: 9 })]
  p.zadania = [{ tytul: 'x', zamkniete: new Date('2026-11-11').getTime(), etapy: [] }] as never
  p.sprawy = [{ status: 'nowa', kategoria: 'promocja', organizacja: null, ostatnia: { kiedy: new Date('2026-11-11').getTime() } }] as never
  p.strony = [{ nazwa: 'Strona', klikniecia: 900, wyswietlenia: 1 }]
  return p
}

describe('ujecia', () => {
  it('bez danych zostaje początek i koniec', () => {
    expect(ujecia(rok, zbierzBilans(rok, puste(), PO)).map((u) => u.id)).toEqual(['start', 'final'])
  })
  it('pełny film mieści się w muzyce', () => {
    const u = ujecia(rok, zbierzBilans(rok, pelne(), PO))
    expect(u.map((x) => x.id)).toEqual(['start', 'ludzie', 'wydarzenia', 'projekt', 'rekord', 'zadania', 'sprawy', 'strony', 'final'])
    expect(u.length * UJECIE_MS).toBeLessThanOrEqual(75_000)
  })
  it('wybiera najgorętszy miesiąc, największy projekt i prawdziwy rekord', () => {
    const u = Object.fromEntries(ujecia(rok, zbierzBilans(rok, pelne(), PO)).map((x) => [x.id, x]))
    expect(u.wydarzenia.opis).toContain('listopad')
    expect(u.wydarzenia.slupki!.filter((s) => s.szczyt)).toHaveLength(1)
    expect(u.projekt).toMatchObject({ tytul: 'Gala', liczba: { wartosc: 340 } })
    // Skok z 1 na 4 to 300%, ale to przypadek, a nie rekord.
    expect(u.rekord).toMatchObject({ tytul: expect.stringContaining('Bieg'), liczba: { wartosc: 50, jednostka: '%' } })
    expect(u.ludzie.liczba!.jednostka).toBe('osób')
  })
})
