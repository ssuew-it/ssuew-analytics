import { describe, expect, it } from 'vitest'
import { naDostep, osoby, sprawyDostepow, type Dostep } from './dostepy'

const d = (n: Partial<Dostep>): Dostep => ({ id: 'a', nazwa: 'Domena', rodzaj: 'domena', url: null, osoby: [], wygasa: null, uwagi: '', ...n })

describe('rejestr dostępów', () => {
  it('waliduje wpis i czyści listę osób', () => {
    expect(naDostep({ nazwa: ' Vercel ', rodzaj: 'konto', url: 'https://vercel.com', osoby: ['Ola', ' Ola ', '', 'Jan'], wygasa: '2027-01-10', uwagi: ' x ' }))
      .toEqual({ nazwa: 'Vercel', rodzaj: 'konto', url: 'https://vercel.com/', osoby: ['Ola', 'Jan'], wygasa: '2027-01-10', uwagi: 'x' })
    for (const z of [null, { nazwa: '' }, { nazwa: 'a', rodzaj: 'inny' }, { nazwa: 'a', rodzaj: 'konto', url: 'http://a.pl' }, { nazwa: 'a', rodzaj: 'konto', wygasa: '2027-02-31' }, { nazwa: 'a', rodzaj: 'konto', osoby: [1] }]) expect(naDostep(z)).toBeNull()
  })

  it('przypomina miesiąc przed końcem, w ostatnim tygodniu pilnie', () => {
    const dzis = { rok: 2026, miesiac: 12, dzien: 29 }
    const s = (wygasa: string | null) => sprawyDostepow([d({ wygasa })], dzis).map((x) => [x.pilnosc, x.tytul, x.szczegol])
    expect(s(null)).toEqual([])
    expect(s('2027-02-15')).toEqual([])
    expect(s('2027-01-20')).toEqual([['wkrotce', 'Kończy się: Domena', 'za 22 dni']])
    expect(s('2026-12-30')).toEqual([['pilne', 'Kończy się: Domena', 'jutro']])
    expect(s('2026-12-29')).toEqual([['pilne', 'Kończy się: Domena', 'dzisiaj']])
    expect(s('2026-12-01')).toEqual([['pilne', 'Wygasło: Domena', 'od 01.12.2026']])
  })

  it('zbiera osoby ze wszystkich dostępów', () => {
    expect(osoby([d({ osoby: ['Ola', 'Jan'] }), d({ osoby: ['Ola'] })])).toEqual(['Jan', 'Ola'])
  })
})
