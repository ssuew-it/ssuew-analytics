import { describe, expect, it } from 'vitest'
import { MAKS_ZMIAN, naOpis, pytanieOPr } from './opisPr'

describe('pytanieOPr', () => {
  const plik = (n: object = {}) => ({ filename: 'app/a.ts', status: 'modified', additions: 3, deletions: 1, patch: '+nowe', ...n })
  it('podaje pliki i zmiany, a z plików blokady tylko nazwę', () => {
    const t = pytanieOPr({ tytul: 'Protokoły', opis: 'Opis autora', pliki: [plik(), plik({ filename: 'package-lock.json', patch: '+smieci' })] })
    expect(t).toContain('app/a.ts (+3 -1)')
    expect(t).toContain('+nowe')
    expect(t).toContain('package-lock.json')
    expect(t).not.toContain('smieci')
  })
  it('wielki PR jest przycięty, ale lista plików zostaje cała', () => {
    const t = pytanieOPr({ tytul: 'x', opis: '', pliki: [plik({ patch: 'z'.repeat(50_000) }), plik({ filename: 'ostatni.ts' })] })
    expect(t.length).toBeLessThan(MAKS_ZMIAN + 5000)
    expect(t).toContain('ostatni.ts')
    expect(t).toContain('przycięte')
  })
})

describe('naOpis', () => {
  it('przyjmuje opis z najwyżej trzema uwagami, resztę odrzuca', () => {
    expect(naOpis({ zmiana: ' Dodaje protokoły. ', uwagi: ['a', '', 'b', 'c', 'd'] })).toEqual({ zmiana: 'Dodaje protokoły.', uwagi: ['a', 'b', 'c'] })
    for (const zle of [null, {}, { zmiana: '', uwagi: [] }, { zmiana: 'x', uwagi: 'nie' }]) expect(naOpis(zle)).toBeNull()
  })
})
