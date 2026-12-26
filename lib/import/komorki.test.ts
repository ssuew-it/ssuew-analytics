import { describe, expect, it } from 'vitest'
import { jednaLiterowka, naEdycje, naLiczbe, naMiesiac, naOkres, okresMiesiaca, rozbijTabele } from './komorki'

describe('rozbijTabele', () => {
  it('tabulatory, a komórka z enterem w cudzysłowie zostaje jedną', () => {
    expect(rozbijTabele('Gala\t12\t"brak ""sali""\ni nagłośnienia"\nWWK\t3\t')).toEqual([['Gala', '12', 'brak "sali"\ni nagłośnienia'], ['WWK', '3', '']])
  })
  it('średnik, gdy nie ma tabulatorów', () => {
    expect(rozbijTabele('a;1\nb;2')).toEqual([['a', '1'], ['b', '2']])
  })
  it.each([
    ['JWK 2025: 52', ['JWK 2025', '52']],
    ['JWK 2025 52', ['JWK 2025', '52']],
    ['Październik 2025 - 45', ['Październik 2025', '45']],
    ['Wigilia 77', ['Wigilia', '77']],
    ['Gala 2026', ['Gala 2026']],
    ['OBECNOŚĆ NA SKS', ['OBECNOŚĆ NA SKS']],
  ])('przepisane ręcznie: %s', (linia, wynik) => {
    expect(rozbijTabele(linia)).toEqual([wynik])
  })
})

describe('liczby, edycje, okresy, miesiące', () => {
  it.each([['1 234,50 zł', 1234.5], ['1.234,5', 1234.5], ['1,234.5', 1234.5], ['4.36', 4.36], ['12%', 12], ['n/a', null], ['#DIV/0!', null], ['', null], ['2025/2026', null]])('%s → %s', (s, n) => {
    expect(naLiczbe(s)).toBe(n)
  })
  it.each([["J'25", "J'25"], ['J’25', "J'25"], ['Rekrutacja Jesienna 25 ', "J'25"], ['Wiosna 2026', "W'26"], ['W26', "W'26"], ['JWK 2025', null], ['Wigilia 2025', null]])('edycja %s → %s', (s, e) => {
    expect(naEdycje(s)?.edycja ?? null).toBe(e)
  })
  it.each([['2025/2026', '2025/2026'], ['25/26', '2025/2026'], ['2526', '2025/2026'], ['2025/2027', null], ['2025', null]])('okres %s → %s', (s, o) => {
    expect(naOkres(s)).toBe(o)
  })
  it.each([['Październik 2025', 10, 2025], ['maj 25', 5, 2025], ['2025-05-01 00:00:00', 5, 2025], ['01.05.2025', 5, 2025], ['Luty', 2, null]])('miesiąc %s', (s, miesiac, rok) => {
    expect(naMiesiac(s)).toEqual({ miesiac, rok })
  })
  it('zwykłe słowo to nie miesiąc', () => expect(naMiesiac('Wigilia 2025')).toBeNull())
  it('rok akademicki zaczyna się w październiku', () => {
    expect(okresMiesiaca(10, 2025)).toBe('2025/2026')
    expect(okresMiesiaca(9, 2025)).toBe('2024/2025')
  })
  it('literówka to jedna litera', () => {
    expect(jednaLiterowka('graduetion', 'graduation')).toBe(true)
    expect(jednaLiterowka('wigilia', 'wigila')).toBe(true)
    expect(jednaLiterowka('animalia', 'adapciak')).toBe(false)
  })
})
