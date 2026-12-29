import { describe, expect, it } from 'vitest'
import { okresPulsu, pulsStrony, sprawdzCzasy, type CzasyStron } from './puls'

const T = Date.parse('2026-12-31T12:00:00Z')
const KWADRANS = 900_000
/** Ostatni pomiar 5 minut temu, wcześniejsze co kwadrans. */
const doba = (...ms: (number | null)[]): CzasyStron => ({ doba: { a: ms.map((m, i) => [T - 300_000 - (ms.length - 1 - i) * KWADRANS, m]) }, dni: {} })
const OSIEM = Array<number>(8).fill(400)

describe('pulsStrony', () => {
  it('zwolnienie widać dopiero, gdy się utrzymuje', () => {
    expect(pulsStrony(doba(...OSIEM, 400, 400, 3000), 'a', T)).toEqual({ ms: 400, typowo: 400, zwalnia: false })
    expect(pulsStrony(doba(...OSIEM, 400, 3000, 3200), 'a', T)).toEqual({ ms: 3000, typowo: 400, zwalnia: true })
  })
  it('dwa razy wolniej, ale niezauważalnie, to nie zwolnienie', () => {
    expect(pulsStrony(doba(...OSIEM, 900, 900, 900), 'a', T)?.zwalnia).toBe(false)
  })
  it('bez historii nie porównuje, bez świeżych pomiarów milczy', () => {
    expect(pulsStrony(doba(3000, 3000, 3000), 'a', T)).toEqual({ ms: 3000, typowo: null, zwalnia: false })
    expect(pulsStrony(doba(400), 'a', T + 2 * 3_600_000)).toBeNull()
    expect(pulsStrony(doba(null, null), 'a', T)).toBeNull()
    expect(pulsStrony(null, 'a', T)).toBeNull()
  })
  it('wzorcem są poprzednie dni, nie dzisiejszy', () => {
    const c = { ...doba(...OSIEM, 3000, 3000, 3000), dni: { a: { '2026-12-28': 2500, '2026-12-29': 2600, '2026-12-30': 2700, '2026-12-31': 9 } } }
    expect(pulsStrony(c, 'a', T)).toEqual({ ms: 3000, typowo: 2600, zwalnia: false })
  })
})

it('wolniejsza strona bije wolniej, z górną granicą', () => {
  expect(okresPulsu(300)).toBeLessThan(okresPulsu(2000))
  expect(okresPulsu(90_000)).toBe(6)
})

it('zły kształt pliku to brak pomiarów', () => {
  for (const x of [null, [], {}, { doba: { a: 1 }, dni: {} }]) expect(sprawdzCzasy(x)).toBeNull()
})
