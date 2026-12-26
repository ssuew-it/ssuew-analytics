import { describe, expect, it } from 'vitest'
import { ekrany, polecenieDodania, szukaj } from './szukaj'

const DZIS = { rok: 2026, miesiac: 12, dzien: 25 }
const w = (tytul: string, opis = 'Orbita') => ({ tytul, opis, link: '/x' })

describe('szukaj', () => {
  it('nie zważa na polskie znaki i wielkość liter, początek tytułu wyżej', () => {
    expect(szukaj('budzet', [w('Nowy Budżet'), w('Gala'), w('Budżet lato')]).map((x) => x.tytul)).toEqual(['Budżet lato', 'Nowy Budżet'])
    expect(szukaj('LODZ', [w('Wyjazd Łódź')])).toHaveLength(1)
  })
  it('wszystkie słowa muszą się zgadzać, także w opisie', () => {
    expect(szukaj('gala orbita', [w('Gala'), w('Gala', 'Dziennik')])).toHaveLength(1)
  })
  it('zarząd nie widzi ekranów właściciela', () => {
    expect(ekrany('board').map((e) => e.link)).not.toContain('/skrzynka')
    expect(ekrany('board').map((e) => e.link)).toContain('/prezentacja')
    expect(ekrany('owner').map((e) => e.link)).toContain('/mapa')
  })
})

describe('polecenieDodania', () => {
  it('rozumie datę słowem, liczbą i względną', () => {
    expect(polecenieDodania('dodaj wydarzenie 12 marca', DZIS)).toEqual({ tytul: '', data: { rok: 2027, miesiac: 3, dzien: 12 } })
    expect(polecenieDodania('Dodaj zebranie zarządu 28.12', DZIS)).toEqual({ tytul: 'zebranie zarządu', data: { rok: 2026, miesiac: 12, dzien: 28 } })
    expect(polecenieDodania('dodaj jutro Gala', DZIS)).toEqual({ tytul: 'Gala', data: { rok: 2026, miesiac: 12, dzien: 26 } })
    expect(polecenieDodania('dodaj Gala 5 maja 2028', DZIS)?.data.rok).toBe(2028)
  })
  it('bez daty, z niemożliwą datą albo bez „dodaj” to zwykłe szukanie', () => {
    expect(polecenieDodania('dodaj Gala', DZIS)).toBeNull()
    expect(polecenieDodania('dodaj Gala 31 lutego', DZIS)).toBeNull()
    expect(polecenieDodania('gala 12 marca', DZIS)).toBeNull()
  })
})
