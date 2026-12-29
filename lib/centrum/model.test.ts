import { describe, expect, it } from 'vitest'
import type { RepoIt } from '@/lib/it/model'
import { zlozStatus } from '@/lib/status/model'
import { noweWdrozenia, zlozCentrum } from './model'

const T = Date.parse('2026-12-31T12:00:00Z')
const repo = (n: Partial<RepoIt>): RepoIt => ({
  nazwa: 'adapciak', url: 'https://github.com/o/adapciak', strona: null, vercel: null, glowna: 'main', zmiana: 0, testy: 'ok', galezie: [], uciete: false, naStart: [], awarie: [],
  pr: [{ nr: 1, tytul: 'x', url: 'u', autor: 'ola', od: 0, stan: 'czeka', testy: 'ok' }, { nr: 2, tytul: 'y', url: 'u', autor: 'ola', od: 0, stan: 'szkic', testy: 'ok' }],
  zmiany: [{ id: 'a', opis: 'feat: nowa strona', kiedy: T - 1000, autor: 'ola' }],
  karta: { opiekun: 'Prywatne Nazwisko', zastepca: '', przeglad: null, linki: [{ nazwa: 'Baza', url: 'https://supabase.com/tajne' }] }, ...n,
})

const adapciak = (c: ReturnType<typeof zlozCentrum>) => c.planety.find((p) => p.id === 'adapciak')?.stan

describe('zlozCentrum', () => {
  it('publiczny ekran nie zdradza niczego z kart projektów', () => {
    const c = JSON.stringify(zlozCentrum([repo({})], zlozStatus([], T, T), T))
    expect(c).not.toContain('Prywatne')
    expect(c).not.toContain('supabase')
    expect(c).not.toContain('ola')
  })
  it('planeta: PR-y jako księżyce, awaria ważniejsza od testów', () => {
    const c = zlozCentrum([repo({}), repo({ nazwa: '.github' })], zlozStatus([{ projekt: 'adapciak', nr: 1, url: 'u', od: T - 1, do: null }], T, T), T)
    expect(c.planety).toHaveLength(8)
    expect(c.planety.find((p) => p.id === 'adapciak')).toEqual({ id: 'adapciak', nazwa: 'Adapciak', grupa: 'strony', stan: 'awaria', pr: 2, ms: null })
    expect(c.wdrozenia).toMatchObject([{ id: 'a', projekt: 'adapciak', nazwa: 'Adapciak', tekst: 'Nowa strona' }])
  })
  it('strona wolniejsza niż zwykle zwalnia, zanim padnie', () => {
    const czasy = { doba: { adapciak: Array.from({ length: 12 }, (_, i): [number, number] => [T - (12 - i) * 900_000, i < 9 ? 300 : 4000]) }, dni: {} }
    expect(zlozCentrum([repo({})], zlozStatus([], T, T, czasy), T).planety.find((p) => p.id === 'adapciak')).toMatchObject({ stan: 'wolno', ms: 4000 })
  })
  it('bez pomiarów stan planety pochodzi z kontroli, nie jest udawany', () => {
    expect(adapciak(zlozCentrum([repo({ testy: null })], null, T))).toBe('nieznany')
    expect(adapciak(zlozCentrum([repo({ testy: 'trwa' })], null, T))).toBe('trwa')
  })
})

describe('bez tokenu GitHuba', () => {
  it('stany stron zostają, a brak wdrożeń nie udaje ciszy', () => {
    const c = zlozCentrum(null, zlozStatus([], T, T), T)
    expect(c).toMatchObject({ github: false, ogolny: 'dziala', wdrozenia: [] })
    expect(adapciak(c)).toBe('dziala')
  })
})

describe('noweWdrozenia', () => {
  const w = (id: string) => ({ id, projekt: 'a', nazwa: 'A', tekst: id, kiedy: 0 })
  it('impuls leci tylko za to, czego nie było przy poprzednim odczycie', () => {
    expect(noweWdrozenia([w('1')], [w('2'), w('1')]).map((x) => x.id)).toEqual(['2'])
    expect(noweWdrozenia(null, [w('1')])).toEqual([])
  })
})
