import { describe, expect, it } from 'vitest'
import type { DaneArkusza } from '@/lib/asystent/dane'
import { sceny } from './sceny'

const DZIS = { rok: 2026, miesiac: 12, dzien: 25 }
const PUSTY: DaneArkusza = { rekrutacje: [], kohorty: [], punkty: [], projekty: [], czlonkowie: [], czasMs: 1, zawiodly: [] }
const r = (edycja: string, sezon: 'jesien' | 'wiosna', rok: number, zgloszenia: number, przyjeci: number) => ({ id: edycja, edycja, sezon, rok, zgloszenia, przyjeci, created_at: '' })
const k = (okres: string, wartosc: number, nazwa: string) => ({ id: okres + nazwa, kategoria: 'SKS', nazwa, okres, wartosc, created_at: '' })

describe('sceny', () => {
  it('bez danych zostaje sama plansza startowa', () => {
    expect(sceny(PUSTY, { wydarzenia: [] }, DZIS).map((s) => s.id)).toEqual(['start'])
  })
  it('ostatnia edycja według roku i sezonu, nie kolejności w arkuszu', () => {
    const s = sceny({ ...PUSTY, rekrutacje: [r("J'26", 'jesien', 2026, 100, 40), r("W'26", 'wiosna', 2026, 50, 30)] }, { wydarzenia: [] }, DZIS)
    expect(s[1]).toMatchObject({ nad: "Rekrutacja J'26", liczba: { wartosc: 100 } })
    expect(s[1].slupki!.dane).toEqual([{ nazwa: "W'26", wartosc: 50 }, { nazwa: "J'26", wartosc: 100, teraz: true }])
    expect(s[2].liczba).toEqual({ wartosc: 40, miejsca: 1, jednostka: '%' })
  })
  it('KPI: ile rośnie z porównywalnych, największe wzrosty najpierw', () => {
    const s = sceny({ ...PUSTY, punkty: [k('2024/2025', 10, 'A'), k('2025/2026', 12, 'A'), k('2024/2025', 10, 'B'), k('2025/2026', 20, 'B'), k('2024/2025', 5, 'C'), k('2025/2026', 4, 'C'), k('2025/2026', 4, 'Nowy')] }, { wydarzenia: [] }, DZIS)
    expect(s[1].liczba).toMatchObject({ wartosc: 2, jednostka: 'z 3' })
    expect(s[1].lista!.map((x) => x.szczegol)).toEqual(['+100%, teraz 20', '+20%, teraz 12'])
  })
})
