import { describe, expect, it } from 'vitest'
import { dniRobocze, czyRoboczy, wielkanoc } from './roboczy'
import { czasySprawy, csvStatystyk, policzStatystyki, type SprawaDoLiczb } from './statystyki'
import { ETYKIETY_KATEGORII } from './widok'
import { poczatekOkresu } from './okresStatystyk'

const D = (m: number, d: number, g = 10) => Date.UTC(2026, m - 1, d, g)
const TERAZ = D(12, 28)
const S = (n: Partial<SprawaDoLiczb> = {}): SprawaDoLiczb => ({
  status: 'zalatwiona', kategoria: 'studenci', oczekujeOd: null, przypisana: null, poczatek: D(12, 7), pierwszaOdpowiedz: D(12, 8), ...n,
})

describe('dni robocze', () => {
  it('Wielkanoc i święta ruchome', () => {
    expect(wielkanoc(2026)).toEqual({ rok: 2026, miesiac: 4, dzien: 5 })
    expect(wielkanoc(2027)).toEqual({ rok: 2027, miesiac: 3, dzien: 28 })
    expect(czyRoboczy({ rok: 2026, miesiac: 4, dzien: 6 })).toBe(false)
    expect(czyRoboczy({ rok: 2026, miesiac: 6, dzien: 4 })).toBe(false)
    expect(czyRoboczy({ rok: 2026, miesiac: 6, dzien: 5 })).toBe(true)
  })
  it('weekend i święta się nie liczą, ten sam dzień to 0', () => {
    expect(dniRobocze(D(12, 7, 8), D(12, 7, 20))).toBe(0)
    expect(dniRobocze(D(12, 11), D(12, 14))).toBe(1)
    // Od 23.12 do 28.12: Wigilia, święta i weekend wolne, zostaje poniedziałek.
    expect(dniRobocze(D(12, 23), D(12, 28))).toBe(1)
  })
})

describe('statystyki', () => {
  it('czas liczy się od ich wiadomości do pierwszej naszej; wątek zaczęty przez nas nie jest zgłoszeniem', () => {
    const ws = [1, 2, 3, 4].map((kiedy) => ({ kiedy }))
    expect(czasySprawy(ws, ['oni', 'oni', 'my', 'my'])).toEqual({ poczatek: 1, pierwszaOdpowiedz: 3 })
    expect(czasySprawy(ws, ['oni', 'oni', 'oni', 'oni'])).toEqual({ poczatek: 1, pierwszaOdpowiedz: null })
    expect(czasySprawy(ws, ['my', 'oni', 'my', 'my'])).toEqual({ poczatek: null, pierwszaOdpowiedz: null })
  })

  it('mediana, średnia, 9 na 10 i procent w terminie', () => {
    const s = policzStatystyki(
      [
        S(), // 1 dzień
        S({ pierwszaOdpowiedz: D(12, 9) }), // 2
        S({ pierwszaOdpowiedz: D(12, 16) }), // 7
        S({ status: 'do-odpowiedzi', oczekujeOd: D(12, 7), pierwszaOdpowiedz: null, przypisana: 'Anna' }), // po terminie
        S({ status: 'do-odpowiedzi', oczekujeOd: D(12, 23), poczatek: D(12, 23), pierwszaOdpowiedz: null }), // jeszcze ma czas
        S({ pierwszaOdpowiedz: null }), // zamknięta bez odpowiedzi
      ],
      D(12, 1), TERAZ,
    )
    expect(s.razem).toEqual({ nowe: 6, odpowiedziane: 3, srednia: 3.3, mediana: 2, p90: 7, wTerminie: 50 })
    expect(s.obciazenie).toEqual([{ osoba: 'Anna', ile: 1 }, { osoba: null, ile: 1 }])
  })

  it('reklamy, pominięte i sprawy sprzed okresu się nie liczą; pusty okres bez dzielenia przez zero', () => {
    const s = policzStatystyki([S({ kategoria: 'newsletter' }), S({ status: 'pominieta' }), S({ poczatek: D(10, 1) })], D(11, 1), TERAZ)
    expect(s.razem).toEqual({ nowe: 0, odpowiedziane: 0, srednia: null, mediana: null, p90: null, wTerminie: null })
    expect(s.miesiace.map((m) => m.miesiac)).toEqual([11, 12])
  })

  it('miesiące przez przełom roku i arkusz z przecinkiem', () => {
    const od = poczatekOkresu(365, TERAZ)
    const s = policzStatystyki([S(), S({ pierwszaOdpowiedz: D(12, 10) })], od, TERAZ)
    expect(s.miesiace[0]).toMatchObject({ rok: 2025, miesiac: 12 })
    expect(s.miesiace).toHaveLength(13)
    const csv = csvStatystyk(s, ETYKIETY_KATEGORII).split('\r\n')
    expect(csv[1]).toBe('studenci;2;2;2;2;3;100')
    expect(csv.at(-1)).toBe('2026-12;2;2')
  })
})
