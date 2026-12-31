import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { TABELE, jestTabela } from '@/lib/gas/schema'

describe('schemat zakładek', () => {
  it('zna siedem zakładek arkusza', () => {
    expect(TABELE).toEqual(['rekrutacje', 'kohorty', 'kpi_punkty', 'projekty', 'nabory', 'czlonkowie', 'kody'])
  })

  it('skrypt arkusza zna te same zakładki, a pojedynczej daty nie oddaje arkuszowi do przerobienia', () => {
    const { SCHEMAT, naKomorke } = new Function(`${readFileSync('apps-script/Kod.gs', 'utf8')}; return { SCHEMAT, naKomorke }`)()
    expect(TABELE.filter((t) => !SCHEMAT[t])).toEqual([])
    expect(Object.keys(SCHEMAT.nabory.kolumny)).toEqual(['id', 'funkcja', 'projekt', 'obszar', 'rok', 'terminy', 'status', 'created_at'])
    expect(naKomorke('2027-01-10', 'text')).toBe("'2027-01-10")
    expect(naKomorke('Gala', 'text')).toBe('Gala')
  })

  it('rozpoznaje poprawną nazwę zakładki', () => {
    expect(jestTabela('kpi_punkty')).toBe(true)
  })

  it('odrzuca nazwę spoza schematu', () => {
    expect(jestTabela('uzytkownicy')).toBe(false)
  })

  it('nie wpuszcza już starej zakładki dwuokresowej', () => {
    // `kpi` zostaje w arkuszu jako archiwum, ale aplikacja nie ma prawa jej czytać.
    expect(jestTabela('kpi')).toBe(false)
  })
})
