import { describe, expect, it } from 'vitest'
import type { Nabor } from '@/types'
import { bezKoordynatoraZaPierwszym, bladNaboru, ileOkazji, nazwaNaboru, poTerminie, policzNabory, przedluzenia, wgFunkcji, wgObszaru } from './nabory'

const DZIS = { rok: 2027, miesiac: 1, dzien: 20 }
let nr = 0
const n = (x: Partial<Nabor> = {}): Nabor =>
  ({ id: String(++nr), funkcja: 'koordynator', projekt: 'Gala', obszar: '', rok: '2026/2027', terminy: '2027-01-10', status: 'trwa', created_at: '', ...x })

describe('nabory', () => {
  it('przedłużenia to terminy po pierwszym', () => {
    expect(przedluzenia(n())).toBe(0)
    expect(przedluzenia(n({ terminy: '2027-01-10, 2027-01-17, 2027-01-24' }))).toBe(2)
  })
  it('odwołany nabór nie liczy się nigdzie', () => {
    expect(policzNabory([n({ terminy: '2027-01-10, 2027-01-17, 2027-01-24' }), n(), n({ status: 'odwolany', terminy: '2027-01-10, 2027-01-17' })]))
      .toEqual({ nabory: 2, przedluzone: 1, przedluzenia: 2 })
  })
  it('zestawienie po funkcji ma wszystkie trzy, a po obszarze tylko zarząd i zespoły', () => {
    const l = [n(), n({ funkcja: 'zarzad', projekt: '', obszar: 'HR', terminy: '2027-01-10, 2027-01-12' }), n({ funkcja: 'zespol', obszar: 'HR' }), n({ funkcja: 'zespol', obszar: 'Promocja' })]
    expect(wgFunkcji(l).map((w) => [w.nazwa, w.nabory, w.przedluzone])).toEqual([['Koordynator', 1, 0], ['Członek zarządu', 1, 1], ['Członkowie zespołów', 2, 0]])
    expect(wgObszaru(l).map((w) => [w.nazwa, w.nabory, w.przedluzone])).toEqual([['HR', 2, 1], ['Promocja', 1, 0]])
  })
  it('projekt bez koordynatora po pierwszym naborze liczy się raz', () => {
    const l = [
      n({ projekt: 'Gala', status: 'nieobsadzony' }), n({ projekt: 'Gala', status: 'obsadzony', terminy: '2027-02-10' }),
      n({ projekt: 'Bal', terminy: '2027-01-10, 2027-01-17', status: 'obsadzony' }),
      n({ projekt: 'TWE', status: 'obsadzony' }), n({ projekt: 'JWK' }),
      n({ projekt: 'RJ', funkcja: 'zespol', obszar: 'HR', status: 'nieobsadzony' }),
    ]
    expect(bezKoordynatoraZaPierwszym(l)).toEqual(['Bal', 'Gala'])
  })
  it('po terminie jest dopiero dzień po ostatnim terminie i tylko, gdy nabór trwa', () => {
    expect(poTerminie(n({ terminy: '2027-01-19' }), DZIS)).toBe(true)
    expect(poTerminie(n({ terminy: '2027-01-20' }), DZIS)).toBe(false)
    expect(poTerminie(n({ terminy: '2027-01-10, 2027-01-25' }), DZIS)).toBe(false)
    expect(poTerminie(n({ status: 'obsadzony' }), DZIS)).toBe(false)
  })
  it('nazwa mówi, kogo i gdzie szukamy', () => {
    expect(nazwaNaboru(n())).toBe('Koordynator · Gala')
    expect(nazwaNaboru(n({ funkcja: 'zarzad', projekt: '', obszar: 'HR' }))).toBe('Członek zarządu · HR')
    expect(nazwaNaboru(n({ funkcja: 'zespol', obszar: 'Promocja' }))).toBe('Zespół · Gala, Promocja')
  })
  it('odmienia liczbę przedłużeń', () => {
    expect([0, 1, 2, 5].map(ileOkazji)).toEqual(['bez przedłużeń', 'przedłużony raz', 'przedłużony 2 razy', 'przedłużony 5 razy'])
  })
})

describe('bladNaboru', () => {
  it('każda funkcja wymaga innych pól', () => {
    expect(bladNaboru(n())).toBeNull()
    expect(bladNaboru(n({ projekt: ' ' }))).toContain('projekt')
    expect(bladNaboru(n({ funkcja: 'zarzad', projekt: '' }))).toContain('obszar')
    expect(bladNaboru(n({ funkcja: 'zespol', obszar: '' }))).toContain('obszar')
    expect(bladNaboru(n({ funkcja: 'prezes' as never }))).toContain('funkcj')
  })
  it('termin musi istnieć, a kolejne być coraz późniejsze', () => {
    expect(bladNaboru(n({ terminy: '' }))).toContain('termin')
    expect(bladNaboru(n({ terminy: '2027-02-31' }))).toContain('termin')
    expect(bladNaboru(n({ terminy: '2027-01-10, 2027-01-10' }))).toContain('późniejsz')
  })
  it('rok to rok akademicki, a status jeden z czterech', () => {
    expect(bladNaboru(n({ rok: '2027' }))).toContain('Rok')
    expect(bladNaboru(n({ status: 'x' as never }))).toContain('status')
  })
})
