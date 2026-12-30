import { describe, expect, it } from 'vitest'
import type { RepoIt } from './model'
import { powiadomienieOPr, zlozPr } from './prTablica'
import type { ZadanieIt } from './zadania'

const T = Date.parse('2026-12-30T12:00:00Z')
const URL7 = 'https://github.com/ssuew-it/crmp-system/pull/7'
const pr = (n: object = {}) => ({ nr: 7, tytul: 'Protokoły', url: URL7, autor: 'ola', od: T, stan: 'czeka' as const, testy: 'ok' as const, ...n })
const repo = (n: Partial<RepoIt> = {}): RepoIt => ({
  nazwa: 'crmp-system', url: 'https://github.com/ssuew-it/crmp-system', strona: null, glowna: 'main', zmiana: T, testy: 'ok', pr: [], galezie: [], uciete: false, naStart: [], zmiany: [], vercel: null, awarie: [], ...n,
})
const karta = (n: Partial<ZadanieIt> = {}): ZadanieIt => ({ id: 'k', tytul: 'Protokoły', projekt: 'crmp-system', kto: 'ola', termin: null, link: URL7, stan: 'robie', przypiete: false, zmiana: 1, ...n })
const zloz = (znane: string[] | null, r: RepoIt[], zadania: ZadanieIt[] = []) => zlozPr(znane, r, zadania, T, () => 'nowe-id')

describe('zlozPr', () => {
  it('nowy PR dostaje kartę w toku i powiadomienie, a drugi raz już nic', () => {
    const w = zloz([], [repo({ pr: [pr()] })])
    expect(w.zapisz).toEqual([karta({ id: 'nowe-id', zmiana: T })])
    expect(w.nowe).toMatchObject([{ projekt: 'crmp-system', tytul: 'Protokoły', autor: 'ola' }])
    const drugi = zloz(w.znane, [repo({ pr: [pr()] })], w.zapisz)
    expect([drugi.zapisz, drugi.nowe]).toEqual([[], []])
  })

  it('pierwsze uruchomienie zakłada karty, ale nie zasypuje telefonu', () => {
    const w = zloz(null, [repo({ pr: [pr()] })])
    expect(w.zapisz).toHaveLength(1)
    expect(w.nowe).toEqual([])
  })

  it('karta usunięta z tablicy nie wraca, a przypięta ręcznie się nie dubluje', () => {
    expect(zloz([URL7], [repo({ pr: [pr()] })]).zapisz).toEqual([])
    expect(zloz([], [repo({ pr: [pr()] })], [karta()]).zapisz).toEqual([])
  })

  it('szkic czeka, aż autor zgłosi go do sprawdzenia', () => {
    const w = zloz([], [repo({ pr: [pr({ stan: 'szkic' })] })])
    expect([w.zapisz, w.nowe, w.znane]).toEqual([[], [], []])
  })

  it('scalony przechodzi do gotowych raz - karty cofniętej ręcznie już nie ruszamy', () => {
    const zamkniete = [{ url: URL7, tytul: 'Protokoły', scalony: true, galaz: 'x', sha: 'a' }]
    const w = zloz([URL7], [repo({ zamkniete })], [karta()])
    expect(w.zapisz).toEqual([karta({ stan: 'gotowe', zmiana: T })])
    expect(w.znane).toEqual([])
    expect(zloz(w.znane, [repo({ zamkniete })], [karta()]).zapisz).toEqual([])
  })

  it('zamknięty bez scalenia zabiera swoją kartę, ale nie taką, którą ktoś uzupełnił', () => {
    const r = [repo({ zamkniete: [{ url: URL7, tytul: 'Protokoły', scalony: false, galaz: 'x', sha: 'a' }] })]
    expect(zloz([URL7], r, [karta()]).usun).toEqual(['k'])
    expect(zloz([URL7], r, [karta({ termin: '2027-01-05' })]).usun).toEqual([])
  })
})

describe('powiadomienieOPr', () => {
  const n = { projekt: 'crmp-system', tytul: 'Protokoły', autor: 'ola' }
  it('zawsze mówi, w którym systemie', () => {
    expect(powiadomienieOPr([n])).toMatchObject({ tytul: 'Nowy PR: CRA', tresc: 'Protokoły · ola', link: '/it' })
    expect(powiadomienieOPr([n, { ...n, projekt: 'admin-os', tytul: 'Ordery' }])).toMatchObject({ tytul: 'Nowe PR do sprawdzenia: 2', tresc: 'CRA: Protokoły\nAdminOS: Ordery' })
  })
})
