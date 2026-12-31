import { describe, expect, it } from 'vitest'
import type { Czlonek, KpiMetric, Rekrutacja } from '@/types'
import { biezacaEdycja, biezacyOkres, rokDoWpisania, zbierzBraki } from './import/braki'
import { naEdycje, przesunOkres } from './import/komorki'
import { zaplanuj } from './import/plan'
import { lataKomisji, obrazKomisji, oknoLat, ostatnieLata, poprzedniRok } from './kpi/komisje'
import { ilorazSerii, serieZWierszy } from './kpi/serie'
import { semestryDoWyboru } from './planer/semestry'
import { kohortyZLudzi } from './retencja/zLudzi'
import { semestrySiatki } from './semestrySiatki'
import { prognozaPrzyjetych } from './stats'

/**
 * Teoria następcy: D.E.C.K. przejmują kolejne kadencje, więc żaden rok nie może
 * być wpisany na sztywno. Każdy test udaje kolejną kadencję, aż do 2035/36.
 */
const KADENCJE = [2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035]
const listopad = (rok: number) => ({ rok, miesiac: 11, dzien: 20 })
const kpi = (kategoria: string, nazwa: string, okres: string, wartosc: number): KpiMetric => ({ id: `${kategoria}|${nazwa}|${okres}`, kategoria, nazwa, okres, wartosc, created_at: '' })
const PUSTY = { rekrutacje: [], kohorty: [], kpi: [], projekty: [], czlonkowie: [] }

describe.each(KADENCJE)('kadencja zaczęta jesienią %i', (rok) => {
  const okres = `${rok}/${rok + 1}`
  const lata = Array.from({ length: rok - 2024 + 1 }, (_, i) => `${2024 + i}/${2025 + i}`)

  it('zna swój rok i swoją rekrutację', () => {
    expect(biezacyOkres(listopad(rok))).toBe(okres)
    expect(biezacaEdycja(listopad(rok))).toEqual({ edycja: `J'${String(rok).slice(2)}`, sezon: 'jesien', rok })
    expect(biezacaEdycja({ rok: rok + 1, miesiac: 2, dzien: 1 }).rok).toBe(rok)
    expect(biezacaEdycja({ rok: rok + 1, miesiac: 4, dzien: 1 })).toEqual({ edycja: `W'${String(rok + 1).slice(2)}`, sezon: 'wiosna', rok: rok + 1 })
    expect(naEdycje(`J’${String(rok).slice(2)}`)?.rok).toBe(rok)
  })

  it('dopisuje nową rekrutację i osoby, a retencja liczy się sama', () => {
    const e = biezacaEdycja(listopad(rok))
    const osoby: Czlonek[] = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, kohorta_edycja: e.edycja, imie_nazwisko: `Osoba ${i}`, status: i ? 'aktywny' : 'nieaktywny', aktywnosc: i ? [1] : [0], created_at: '' }))
    const rekr = [{ id: 'r', ...e, zgloszenia: 30, przyjeci: 10, created_at: '' }] as Rekrutacja[]
    const [k] = kohortyZLudzi([], osoby, rekr, { rok: rok + 1, miesiac: 4, dzien: 1 })
    expect(k).toMatchObject({ edycja: e.edycja, rok, n_czlonkow: 9, odpadli: 1, avg_retention_sem: 2 })
    expect(prognozaPrzyjetych([{ ...rekr[0], id: 'a', rok: rok - 1 }, rekr[0]], 2).at(-1)?.sezon).toBe('jesien')
  })

  it('siatka najstarszych roczników rośnie, a długa historia daje się zaimportować', () => {
    const siatka = semestrySiatki('jesien', 2022, listopad(rok), 0)
    expect(siatka.at(-1)).toMatchObject({ sezon: 'wiosna', rok: rok + 1 })
    const plan = zaplanuj([{ zbior: 'czlonkowie', pola: { kohorta_edycja: "J'22", imie_nazwisko: 'Osoba', aktywnosc: siatka.map(() => 1) } }], PUSTY)
    expect(plan[0].blad).toBeUndefined()
  })

  it('ma gdzie wpisać KPI i dostaje przypomnienie o brakach', () => {
    const wiersze = lata.slice(0, -1).map((o, i) => kpi('Wydarzenia', 'Gala', o, 10 + i))
    expect(rokDoWpisania(lata.at(-2), listopad(rok))).toBe(okres)
    expect(zbierzBraki({ ...PUSTY, kpi: wiersze }, listopad(rok)).find((g) => g.id === 'kpi-teraz')?.braki[0].wiersz.pola.okres).toBe(okres)
    expect(ilorazSerii(serieZWierszy([...wiersze, kpi('Wydarzenia', 'Gala', okres, 2 * (10 + lata.length - 2))])[0])).toBe(2)
  })

  it('widzi wszystkie lata komisji, także pominięty przez poprzednika', () => {
    const pominiety = przesunOkres(okres, -1)
    const komisje = obrazKomisji(lata.filter((o) => o !== pominiety && o !== okres).map((o) => kpi('Komisja HR', 'Zebranie: Maj', o, 5)))
    const wszystkie = lataKomisji(komisje, okres)
    expect(wszystkie).toEqual(lata)
    expect(oknoLat(wszystkie, okres)).toEqual(lata.slice(-3))
    expect(oknoLat(wszystkie, '2024/2025')).toEqual(lata.slice(0, 3))
    expect(ostatnieLata(komisje)?.teraz).toBe(przesunOkres(okres, -2))
    expect(poprzedniRok(komisje, okres)).toBe(przesunOkres(okres, -2))
  })

  it('Planer ma jego semestry', () => {
    expect(semestryDoWyboru(new Date(Date.UTC(rok, 10, 20))).map((s) => s.id)).toContain(`${rok}L`)
  })
})

describe('rok podpowiadany przy wpisywaniu', () => {
  it('nie wybiega w przyszłość, gdy bieżący rok jest dopiero wpisywany', () => {
    expect(rokDoWpisania('2027/2028', listopad(2027))).toBe('2027/2028')
    expect(rokDoWpisania('2025/2026', listopad(2027))).toBe('2026/2027')
    expect(rokDoWpisania(undefined, listopad(2027))).toBe('2027/2028')
  })
})
