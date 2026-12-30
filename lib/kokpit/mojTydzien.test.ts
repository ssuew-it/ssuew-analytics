import { expect, it } from 'vitest'
import { POLA_DOMYSLNE, type Wydarzenie } from '@/lib/planer/typy'
import { mojaOsoba, mojTydzien } from './mojTydzien'

const DZIS = { rok: 2026, miesiac: 12, dzien: 30 }
const w = (id: string, dzien: number, osoby: string[], n: Partial<Wydarzenie> = {}): Wydarzenie =>
  ({ id, tytul: id, kategoria: 'ZEBRANIA', rok: 2026, miesiac: 12, dzien, godzina: null, sala: null, osoby, ...POLA_DOMYSLNE, ...n })

it('podpis kodu pasuje do osoby także z dopiskiem, ale nie do dłuższego imienia', () => {
  expect(mojaOsoba('jula', ['Jula', 'Jan'])).toBe('Jula')
  expect(mojaOsoba('Jan - telefon', ['Jula', 'Jan'])).toBe('Jan')
  expect(mojaOsoba('Janina', ['Jan'])).toBeNull()
  expect(mojaOsoba('Zarząd', ['Jan'])).toBeNull()
})
it('najbliższe siedem dni: moje i wspólne, bez cudzych i minionych', () => {
  const t = mojTydzien([w('cudze', 30, ['Jan']), w('moje', 31, ['Jula'], { godzina: '18:00' }), w('wspólne', 30, ['wszyscy']), w('było', 29, ['Jula']), w('trwa', 28, ['Jula'], { dni: 4 }),
    w('za tydzień', 6, ['Jula'], { rok: 2027, miesiac: 1 }), w('ostatni dzień', 5, ['Jula'], { rok: 2027, miesiac: 1 })], 'Jula', ['Jula', 'Jan'], DZIS)
  expect(t.osoba).toBe('Jula')
  expect(t.pozycje.map((p) => [p.tytul, p.kiedy, p.wspolne])).toEqual([['trwa', 'trwa', false], ['wspólne', 'dziś', true], ['moje', 'jutro 18:00', false], ['ostatni dzień', 'wt', false]])
})
it('nierozpoznany podpis widzi tylko wspólne', () => {
  const t = mojTydzien([w('moje', 31, ['Jula']), w('wspólne', 30, ['wszyscy'])], 'Zarząd', ['Jula'], DZIS)
  expect(t).toMatchObject({ osoba: null, pozycje: [{ tytul: 'wspólne' }] })
})
