import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ dok: {} as Record<string, Record<string, unknown>>, pr: true, wyslij: vi.fn() }))
vi.mock('@/lib/firebase/admin', () => {
  const firestore = {
    runTransaction: (f: (t: unknown) => unknown) => f({
      get: async (r: { n: string }) => ({ data: () => m.dok[r.n] }),
      set: (r: { n: string }, d: object, o?: { merge: boolean }) => { m.dok[r.n] = { ...(o?.merge && m.dok[r.n]), ...d } },
    }),
  }
  return { zespolItRef: (n: string) => ({ n, firestore }), bazaAdmin: () => firestore, zgloszeniaItRef: vi.fn() }
})
vi.mock('@/lib/nadzis/dane', () => ({ czytajUstawieniaNaDzis: async () => ({ mail: false, adres: '', alarm: true, pr: m.pr }) }))
vi.mock('@/lib/nadzis/telefon', () => ({ wyslijNaTelefony: m.wyslij }))

import type { RepoIt } from './model'
import { dopilnujPr } from './prDane'

const T = 1_000_000_000_000
const URL7 = 'https://github.com/ssuew-it/crmp-system/pull/7'
const repo: RepoIt = {
  nazwa: 'crmp-system', url: 'u', strona: null, glowna: 'main', zmiana: T, testy: 'ok', galezie: [], uciete: false, naStart: [], zmiany: [], vercel: null, awarie: [],
  pr: [{ nr: 7, tytul: 'Protokoły', url: URL7, autor: 'ola', od: T, stan: 'czeka', testy: 'ok' }],
}

beforeEach(() => {
  m.dok = { pr: { znane: [] } }
  m.pr = true
  m.wyslij.mockReset().mockResolvedValue({ wyslane: 1, nieudane: 0 })
})

describe('dopilnujPr', () => {
  it('nowy PR: karta na tablicy i jedno powiadomienie z nazwą systemu', async () => {
    await dopilnujPr([repo], T)
    await dopilnujPr([repo], T + 1)
    expect(Object.values(m.dok.zadania)).toEqual([expect.objectContaining({ tytul: 'Protokoły', projekt: 'crmp-system', stan: 'robie', link: URL7 })])
    expect(m.wyslij).toHaveBeenCalledTimes(1)
    expect(m.wyslij).toHaveBeenCalledWith(expect.objectContaining({ tytul: 'Nowy PR: CRA' }))
  })
  it('wyłączone powiadomienia nie wyłączają tablicy', async () => {
    m.pr = false
    await dopilnujPr([repo], T)
    expect(Object.values(m.dok.zadania)).toHaveLength(1)
    expect(m.wyslij).not.toHaveBeenCalled()
  })
})
