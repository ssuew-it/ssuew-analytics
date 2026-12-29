import { describe, expect, it } from 'vitest'
import { procent, zlozStatus } from './model'
import { USLUGI } from './uslugi'

const t = (s: string) => Date.parse(s)
const TERAZ = t('2026-12-31T12:00:00Z')
const a = (projekt: string, od: string, dO: string | null) => ({ projekt, nr: 1, url: 'https://github.com/x', od: t(od), do: dO ? t(dO) : null })
const usluga = (s: ReturnType<typeof zlozStatus>, id: string) => s.uslugi.find((u) => u.id === id)!

describe('zlozStatus', () => {
  it('działa tylko wtedy, gdy strażnik niedawno sprawdzał', () => {
    expect(zlozStatus([], TERAZ - 600_000, TERAZ).ogolny).toBe('dziala')
    const cisza = zlozStatus([], TERAZ - 5 * 3_600_000, TERAZ)
    expect(cisza.ogolny).toBe('nieznany')
    expect(cisza.uslugi.every((u) => u.stan === 'nieznany')).toBe(true)
    expect(zlozStatus([], null, TERAZ).ogolny).toBe('nieznany')
  })

  it('trwająca awaria gasi tylko swoją usługę', () => {
    const s = zlozStatus([a('crmp-system', '2026-12-31T11:00:00Z', null)], TERAZ, TERAZ)
    expect(s.ogolny).toBe('awaria')
    expect(usluga(s, 'crmp-system').stan).toBe('awaria')
    expect(usluga(s, 'adapciak').stan).toBe('dziala')
  })

  it('dzieli awarię na dni czasu Warszawy, a dni sprzed pomiarów są puste', () => {
    // 22:30-23:30 UTC to w Warszawie 23:30-00:30, po pół godziny na dzień.
    const u = usluga(zlozStatus([a('adapciak', '2026-12-29T22:30:00Z', '2026-12-29T23:30:00Z')], TERAZ, TERAZ), 'adapciak')
    expect(u.dni).toHaveLength(60)
    expect(u.dni.slice(-4).map((d) => [d.dzien, d.stan, d.minuty])).toEqual([
      ['2026-12-28', 'brak', 0], ['2026-12-29', 'awaria', 30], ['2026-12-30', 'awaria', 30], ['2026-12-31', 'dziala', 0],
    ])
    // Od północy 29.12 do 13:00 31.12 czasu Warszawy: 61 godzin, z czego 1 bez działania.
    expect(u.dostepnosc).toBeCloseTo((60 / 61) * 100, 5)
  })

  it('awarie nieznanych projektów nie wchodzą na publiczną stronę', () => {
    expect(zlozStatus([a('tajne', '2026-12-31T11:00:00Z', null)], TERAZ, TERAZ)).toMatchObject({ ogolny: 'dziala', historia: [] })
    expect(zlozStatus([], TERAZ, TERAZ).uslugi).toHaveLength(USLUGI.length)
  })
})

describe('procent', () => {
  it('nie zaokrągla w górę do 100, jeśli była awaria', () => {
    expect(procent(99.999)).toBe('99,99%')
    expect(procent(100)).toBe('100%')
  })
})
