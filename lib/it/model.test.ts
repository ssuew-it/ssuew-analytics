import { describe, expect, it } from 'vitest'
import { doUsuniecia, kolejkaIt, naRepozytoria, sprawyIt, type RepoIt } from './model'

const TERAZ = Date.parse('2026-12-28T12:00:00Z')
const DZIEN = 86_400_000
const przed = (dni: number) => TERAZ - dni * DZIEN

const repo = (n: Partial<RepoIt> = {}): RepoIt => ({
  nazwa: 'crmp', url: 'https://github.com/o/crmp', strona: null, glowna: 'main', zmiana: TERAZ, testy: 'ok', pr: [], galezie: [], uciete: false, naStart: [], zmiany: [], vercel: null, awarie: [], ...n,
})
const pr = (n: object = {}) => ({ nr: 2, tytul: 'Zmiana', url: 'https://github.com/o/crmp/pull/2', autor: 'ola', od: przed(3), stan: 'czeka' as const, testy: 'ok' as const, ...n })
const galaz = (n: object = {}) => ({ nazwa: 'nowe', url: 'u', autor: 'ola', ostatni: przed(8), wlasne: 3, maPr: false, ...n })

describe('sprawyIt', () => {
  it('spokojne repozytorium nic nie zgłasza', () => {
    expect(sprawyIt([repo({ pr: [pr({ od: przed(1) })], galezie: [galaz({ ostatni: przed(2) })] })], TERAZ)).toEqual([])
  })

  it('czerwone testy na gałęzi głównej są pilne', () => {
    expect(sprawyIt([repo({ testy: 'blad' })], TERAZ)).toMatchObject([{ pilnosc: 'pilne', tytul: 'crmp: kontrole nie przechodzą na main' }])
  })

  it('PR: czeka od 2 dni, zatwierdzony od razu, do poprawy po tygodniu, szkic nigdy', () => {
    const l = sprawyIt([repo({ pr: [
      pr(), pr({ nr: 3, stan: 'zatwierdzony', od: TERAZ }), pr({ nr: 4, stan: 'poprawki', od: przed(3) }), pr({ nr: 5, stan: 'poprawki', od: przed(8) }), pr({ nr: 6, stan: 'szkic', od: przed(30) }),
    ] })], TERAZ)
    expect(l.map((x) => [x.pilnosc, x.tytul])).toEqual([
      ['dzis', 'Sprawdź PR w crmp: Zmiana'],
      ['dzis', 'Scal PR w crmp: Zmiana'],
      ['wkrotce', 'PR w crmp czeka na poprawki: Zmiana'],
    ])
    expect(l[0].szczegol).toBe('#2 · ola · czeka 3 dni')
  })

  it('trwająca awaria jest pilna, zakończona już nie', () => {
    const a = { projekt: 'crmp', nr: 9, url: 'w', od: TERAZ }
    expect(sprawyIt([repo({ awarie: [{ ...a, do: null }] })], TERAZ)).toMatchObject([{ pilnosc: 'pilne', tytul: 'Nie działa: crmp' }])
    expect(sprawyIt([repo({ awarie: [{ ...a, do: TERAZ }] })], TERAZ)).toEqual([])
  })

  it('przegląd projektu przypomina po pół roku; bez daty nie nęka', () => {
    const k = (przeglad: string | null) => sprawyIt([repo({ karta: { opiekun: 'Ola', zastepca: '', przeglad, linki: [] } })], TERAZ)
    expect(k(null)).toEqual([])
    expect(k('2026-09-01')).toEqual([])
    expect(k('2026-06-01')).toMatchObject([{ id: 'przeglad:crmp:2026-06-01', pilnosc: 'wkrotce', tytul: 'Przejrzyj projekt crmp', szczegol: 'opiekun: Ola · ostatnio 210 dni temu' }])
  })

  it('gałąź z pracą bez PR po tygodniu; scalona, z PR i nieporównana nie', () => {
    const l = sprawyIt([repo({ galezie: [galaz(), galaz({ nazwa: 'a', wlasne: 0 }), galaz({ nazwa: 'b', maPr: true }), galaz({ nazwa: 'c', wlasne: null })] })], TERAZ)
    expect(l.map((x) => x.tytul)).toEqual(['Gałąź bez PR w crmp: nowe'])
    // Nowy commit zmienia id, więc odhaczona gałąź wraca, gdy ktoś znów na niej utknie.
    expect(l[0].id).toBe(`galaz:crmp:nowe:${przed(8)}`)
  })
})

describe('kolejkaIt', () => {
  it('świeży PR widać od razu, z systemem; szkicu nie', () => {
    const l = kolejkaIt([repo({ nazwa: 'crmp-system', pr: [pr({ od: TERAZ }), pr({ nr: 3, stan: 'szkic' })] })], TERAZ)
    expect(l).toMatchObject([{ projekt: 'crmp-system', nazwa: 'Zmiana', co: 'do sprawdzenia', zalega: false, tytul: 'Sprawdź PR w CRA: Zmiana' }])
  })
  it('awaria należy do systemu, który padł, a nie do repozytorium strażnika', () => {
    expect(kolejkaIt([repo({ nazwa: '.github', awarie: [{ projekt: 'admin-os', nr: 1, url: 'w', od: TERAZ, do: null }] })], TERAZ)[0]).toMatchObject({ projekt: 'admin-os', tytul: 'Nie działa: AdminOS' })
  })
  it('gałąź scalona przez squash jest do usunięcia, a nie „bez PR”', () => {
    const g = galaz({ scalona: true })
    expect(doUsuniecia(g)).toBe(true)
    expect(kolejkaIt([repo({ galezie: [g] })], TERAZ)).toEqual([])
    expect(doUsuniecia(galaz({ maPr: true, wlasne: 0 }))).toBe(false)
  })
})

describe('naRepozytoria', () => {
  const surowe = {
    name: 'admin-os', url: 'https://github.com/o/admin-os', homepageUrl: '', isArchived: false, pushedAt: '2026-12-28T12:00:00Z',
    defaultBranchRef: { name: 'master', target: { committedDate: '2026-12-26T12:00:00Z', statusCheckRollup: { state: 'PENDING' }, status: { contexts: [{ context: 'Vercel', targetUrl: 'https://vercel.com/o/inna-nazwa/Abc123' }] }, history: { nodes: [{ oid: 'abc', message: 'feat: x\n\nDlaczego: y', committedDate: '2026-12-26T12:00:00Z', author: { name: 'Ola', user: null } }] } } },
    awarie: { nodes: [{ number: 9, title: 'Nie działa: crmp', url: 'w', createdAt: '2026-12-26T12:00:00Z', closedAt: null }] },
    issues: { nodes: [{ number: 7, title: 'Popraw stopkę', url: 'i' }] },
    pullRequests: { nodes: [{ number: 1, title: 'T', url: 'p', createdAt: '2026-12-27T12:00:00Z', isDraft: false, reviewDecision: 'APPROVED', author: null, commits: { nodes: [{ commit: { statusCheckRollup: { state: 'ERROR' } } }] } }] },
    refs: { totalCount: 61, nodes: [
      { name: 'master', target: { committedDate: '2026-12-28T12:00:00Z', author: null }, associatedPullRequests: { totalCount: 0 }, compare: { behindBy: 0 } },
      { name: 'feat/x#1', target: { committedDate: '2026-12-20T12:00:00Z', author: { name: 'Ola', user: null } }, associatedPullRequests: { totalCount: 1 }, compare: { behindBy: 3 } },
      { name: 'obca', target: { committedDate: '2026-04-08T12:00:00Z', author: { name: 'X', user: { login: 'x' } } }, associatedPullRequests: { totalCount: 0 }, compare: null },
    ] },
  }

  it('pomija archiwalne i gałąź główną, czyta stany', () => {
    const [r, ...reszta] = naRepozytoria([surowe, { ...surowe, isArchived: true }])
    expect(reszta).toEqual([])
    expect(r).toMatchObject({ nazwa: 'admin-os', strona: null, glowna: 'master', testy: 'trwa', uciete: true, zmiana: przed(2) })
    expect(r.vercel).toBe('https://vercel.com/o/inna-nazwa')
    expect(r.awarie).toEqual([{ projekt: 'crmp', nr: 9, url: 'w', od: przed(2), do: null }])
    expect(r.naStart).toEqual([{ nr: 7, tytul: 'Popraw stopkę', url: 'i' }])
    expect(r.zmiany).toEqual([{ id: 'abc', opis: 'feat: x', kiedy: przed(2), autor: 'Ola' }])
    expect(r.pr).toEqual([{ nr: 1, tytul: 'T', url: 'p', autor: 'nieznany', od: przed(1), stan: 'zatwierdzony', testy: 'blad' }])
    expect(r.galezie).toEqual([
      { nazwa: 'feat/x#1', url: 'https://github.com/o/admin-os/tree/feat/x%231', autor: 'Ola', ostatni: przed(8), wlasne: 3, maPr: true },
      { nazwa: 'obca', url: 'https://github.com/o/admin-os/tree/obca', autor: 'x', ostatni: Date.parse('2026-04-08T12:00:00Z'), wlasne: null, maPr: false },
    ])
  })

  it('pomija gałęzie automatów i rozpoznaje scalone przez squash', () => {
    const ref = (name: string, oid: string) => ({ name, target: { oid, committedDate: '2026-12-20T12:00:00Z', author: null }, associatedPullRequests: { totalCount: 0 }, compare: { behindBy: 2 } })
    const [r] = naRepozytoria([{ ...surowe,
      zamkniete: { nodes: [{ url: 'p9', title: 'S', state: 'MERGED', headRefName: 'scalona', headRefOid: 'a1' }, { url: 'p8', title: 'D', state: 'MERGED', headRefName: 'dopisana', headRefOid: 'b1' }] },
      refs: { totalCount: 3, nodes: [ref('pomiary', 'x'), ref('scalona', 'a1'), ref('dopisana', 'b2')] },
    }])
    expect(r.galezie.map((g) => [g.nazwa, g.scalona ?? false])).toEqual([['scalona', true], ['dopisana', false]])
    expect(r.zamkniete?.[0]).toEqual({ url: 'p9', tytul: 'S', scalony: true, galaz: 'scalona', sha: 'a1' })
  })

  it('puste repozytorium nie wywraca listy', () => {
    expect(naRepozytoria([{ ...surowe, defaultBranchRef: null, pullRequests: { nodes: [] }, refs: null }])).toMatchObject([{ glowna: 'main', testy: null, galezie: [], uciete: false, zmiany: [], vercel: null }])
  })
})
