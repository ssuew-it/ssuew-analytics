import { describe, expect, it } from 'vitest'
import type { RepoIt } from './model'
import { dziennikWdrozen, opisZmiany } from './wdrozenia'

const TERAZ = Date.parse('2026-12-29T12:00:00Z')
const repo = (nazwa: string, zmiany: [string, string][]): RepoIt => ({
  nazwa, url: `https://github.com/o/${nazwa}`, strona: null, glowna: 'main', zmiana: 0, testy: null, pr: [], galezie: [], uciete: false, naStart: [], vercel: null, awarie: [],
  zmiany: zmiany.map(([opis, kiedy], i) => ({ id: `${nazwa}${i}`, opis, kiedy: Date.parse(kiedy), autor: 'ola' })),
})

describe('opisZmiany', () => {
  it('rozumie opisy według zasad i zostawia zwykłe', () => {
    expect(opisZmiany('feat(kopia): cotygodniowa kopia')).toEqual({ rodzaj: 'nowe', tekst: 'Cotygodniowa kopia', obszar: 'kopia' })
    expect(opisZmiany('fix: literówka (#12)')).toEqual({ rodzaj: 'naprawa', tekst: 'Literówka', obszar: null })
    expect(opisZmiany('feat(api)!: nowy adres')).toMatchObject({ rodzaj: 'nowe', obszar: 'api' })
    expect(opisZmiany('Poprawka Tasków')).toEqual({ rodzaj: 'zmiana', tekst: 'Poprawka Tasków', obszar: null })
  })

  it('pomija to, czego użytkownik strony nie zobaczy', () => {
    for (const o of ['docs: README', 'ci: testy', 'test(x): y', 'chore: z', 'build: npm', 'refactor(x): y', 'Merge pull request #3 from o/x', "Merge branch 'main'", 'Merge testy-wewnetrzne: osoby i termin']) expect(opisZmiany(o)).toBeNull()
  })
})

describe('dziennikWdrozen', () => {
  it('łączy projekty, dzieli na dni czasu Warszawy, najnowsze pierwsze, 30 dni wstecz', () => {
    const d = dziennikWdrozen([
      repo('a', [['feat: x', '2026-12-28T23:30:00Z'], ['fix: stare', '2026-11-01T10:00:00Z']]),
      repo('b', [['fix: y', '2026-12-29T09:00:00Z'], ['docs: nic', '2026-12-29T10:00:00Z']]),
    ], TERAZ)
    // 23:30 UTC to w Warszawie już następny dzień.
    expect(d.map((x) => [x.dzien, x.wpisy.map((w) => `${w.repo}: ${w.tekst}`)])).toEqual([['2026-12-29', ['b: Y', 'a: X']]])
    expect(d[0].wpisy[0].url).toBe('https://github.com/o/b/commit/b0')
  })
})
