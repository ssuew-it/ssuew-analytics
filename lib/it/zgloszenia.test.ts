import { describe, expect, it } from 'vitest'
import { adresZgloszenia, naZgloszenie, sprawyZgloszen, type Zgloszenie } from './zgloszenia'

const Z: Zgloszenie = { id: '1', projekt: 'crmp-system', rodzaj: 'blad', opis: 'Nie da się & zapisać\nsali', kontakt: 'ola@x.pl', kiedy: 0 }

describe('zgłoszenia ze strony', () => {
  it('przyjmuje tylko znane projekty i sensowny opis', () => {
    expect(naZgloszenie({ projekt: 'crmp-system', rodzaj: 'blad', opis: '  Nie działa zapis  ', kontakt: '' })).toEqual({ projekt: 'crmp-system', rodzaj: 'blad', opis: 'Nie działa zapis', kontakt: '' })
    expect(naZgloszenie({ projekt: 'nie-wiem', rodzaj: 'pomysl', opis: 'Dodajcie mapę kampusu' })?.projekt).toBe('nie-wiem')
    for (const z of [null, { projekt: 'obcy', rodzaj: 'blad', opis: 'Nie działa zapis' }, { projekt: '.github', rodzaj: 'blad', opis: 'Nie działa zapis' }, { projekt: 'crmp-system', rodzaj: 'x', opis: 'Nie działa zapis' }, { projekt: 'crmp-system', rodzaj: 'blad', opis: 'źle' }]) expect(naZgloszenie(z)).toBeNull()
    expect(naZgloszenie({ projekt: 'crmp-system', rodzaj: 'blad', opis: 'x'.repeat(5000) })?.opis).toHaveLength(1500)
  })

  it('formularz GitHuba dostaje opis, ale nigdy kontakt - repozytoria są publiczne', () => {
    const u = new URL(adresZgloszenia(Z)!)
    expect(u.pathname).toBe('/ssuew-it/crmp-system/issues/new')
    expect(u.searchParams.get('title')).toBe('Nie da się & zapisać')
    expect(u.searchParams.get('body')).toContain('sali')
    expect(decodeURIComponent(u.href)).not.toContain('ola@x.pl')
    expect(adresZgloszenia({ ...Z, projekt: 'nie-wiem' })).toBeNull()
  })

  it('„nie działa” jest pilne', () => {
    expect(sprawyZgloszen([Z, { ...Z, id: '2', rodzaj: 'nie-dziala' }]).map((s) => [s.id, s.pilnosc])).toEqual([['zgloszenie:1', 'dzis'], ['zgloszenie:2', 'pilne']])
  })
})
