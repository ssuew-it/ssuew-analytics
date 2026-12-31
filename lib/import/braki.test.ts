import { describe, expect, it } from 'vitest'
import { zbierzBraki } from './braki'
import type { StanArkusza } from './plan'

const DZIS = { rok: 2026, miesiac: 12, dzien: 26 }
const PUSTY: StanArkusza = { rekrutacje: [], kohorty: [], kpi: [], projekty: [], czlonkowie: [] }
const r = (edycja: string, sezon: string, rok: number) => ({ id: edycja, edycja, sezon, rok, zgloszenia: 10, przyjeci: 5, created_at: '' })
const p = (nazwa: string, okres: string, wartosc = 1, kategoria = 'SKS') => ({ id: nazwa + okres, kategoria, nazwa, okres, wartosc, created_at: '' })
const tytuly = (s: Partial<StanArkusza>, grupa: string) => zbierzBraki({ ...PUSTY, ...s } as StanArkusza, DZIS).find((g) => g.id === grupa)?.braki.map((b) => b.tytul) ?? []

describe('zbierzBraki', () => {
  it('pusty arkusz: brakuje tylko ostatniej rekrutacji', () => {
    expect(zbierzBraki(PUSTY, DZIS).map((g) => g.id)).toEqual(['rekrutacje'])
    expect(tytuly({}, 'rekrutacje')).toEqual(["Rekrutacja J'26"])
  })
  it('dziura w środku historii rekrutacji też się liczy', () => {
    expect(tytuly({ rekrutacje: [r("J'25", 'jesien', 2025), r("J'26", 'jesien', 2026)] as never }, 'rekrutacje')).toEqual(["Rekrutacja W'26"])
  })
  it('miesiąc, który minął, jest zaległy, a grudzień i styczeń jeszcze nie', () => {
    const kpi = ['Listopad', 'Grudzień', 'Styczeń'].map((m) => p(m, '2025/2026')) as never
    expect(tytuly({ kpi }, 'kpi')).toEqual(['SKS: Listopad 2026/2027'])
    expect(tytuly({ kpi }, 'kpi-teraz')).toEqual([])
  })
  it('wydarzenie bieżącego roku czeka osobno, a dziura sprzed roku jest zaległa', () => {
    const kpi = [p('Gala', '2024/2025', 64, 'Wydarzenia')] as never
    expect(tytuly({ kpi }, 'kpi')).toEqual(['Wydarzenia: Gala 2025/2026'])
    expect(tytuly({ kpi }, 'kpi-teraz')).toEqual(['Wydarzenia: Gala 2026/2027'])
    expect(zbierzBraki({ ...PUSTY, kpi }, DZIS).find((g) => g.id === 'kpi')!.braki[0].podpowiedz).toBe('poprzednio 64')
  })
  it('projekt pokazuje tylko pola z zerem', () => {
    const projekty = [{ projekt: 'Gala', edycja: '2025/2026', budzet_plan: 100, budzet_wydany: 0, uczestnicy: 0 }] as never
    expect(zbierzBraki({ ...PUSTY, projekty }, DZIS).find((g) => g.id === 'projekty')!.braki[0].pola.map((x) => x.pole)).toEqual(['budzet_wydany', 'uczestnicy'])
  })
  it('rekrutacja bez kohorty', () => {
    expect(tytuly({ rekrutacje: [r("J'25", 'jesien', 2025)] as never }, 'kohorty')).toEqual(["Retencja J'25"])
  })
  it('nie pyta o retencję edycji z listą osób ani takiej, która jest w okresie próbnym', () => {
    const stan = { rekrutacje: [r("J'25", 'jesien', 2025), r("J'26", 'jesien', 2026)], czlonkowie: [{ kohorta_edycja: "J'25" }] } as never
    expect(tytuly(stan, 'kohorty')).toEqual([])
  })
})
