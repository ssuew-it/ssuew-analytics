import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ dok: {} as Record<string, unknown>, model: vi.fn(), podlaczony: true }))
vi.mock('@/lib/firebase/admin', () => ({ zespolItRef: () => ({ get: async () => ({ data: () => m.dok }), set: async (d: object) => { m.dok = { ...m.dok, ...d } } }) }))
vi.mock('firebase-admin/firestore', () => ({ FieldValue: { delete: () => undefined } }))
vi.mock('@/lib/asystent/model', () => ({ zapytajModel: m.model, modelPodlaczony: () => m.podlaczony }))

import type { RepoIt } from './model'
import { czytajOpisy, dopilnujOpisow } from './opisPrDane'

const adres = (nr: number) => `https://github.com/ssuew-it/crmp-system/pull/${nr}`
const pr = (nr: number, sha = 'a') => ({ nr, tytul: 'T', url: adres(nr), autor: 'ola', od: 0, stan: 'czeka' as const, testy: null, sha })
const repo = (...lista: RepoIt['pr']) => [{ nazwa: 'crmp-system', pr: lista } as RepoIt]

beforeEach(() => {
  m.dok = {}
  m.podlaczony = true
  m.model.mockReset().mockResolvedValue({ tekst: '{"zmiana":"Dodaje protokoły.","uwagi":[]}', model: 'x' })
  vi.stubGlobal('fetch', vi.fn(async (u: string) => {
    const nr = Number(/pulls\/(\d+)/.exec(u)![1])
    return new Response(JSON.stringify(u.includes('/files') ? [] : { title: 'T', body: null, html_url: adres(nr), head: { sha: 'a' } }))
  }))
})
afterEach(() => vi.unstubAllGlobals())

describe('dopilnujOpisow', () => {
  it('opisuje dwa PR na obieg, aktualnych nie rusza, a po nowym commicie pisze od nowa', async () => {
    await dopilnujOpisow(repo(pr(1), pr(2), pr(3)))
    expect(m.model).toHaveBeenCalledTimes(2)
    await dopilnujOpisow(repo(pr(1), pr(2), pr(3)))
    expect(m.model).toHaveBeenCalledTimes(3)
    await dopilnujOpisow(repo(pr(1), pr(2), pr(3)))
    expect(m.model).toHaveBeenCalledTimes(3)
    await dopilnujOpisow(repo(pr(1, 'b'), pr(2), pr(3)))
    expect(m.model).toHaveBeenCalledTimes(4)
  })
  it('zamknięty PR traci opis, a bez modelu nic nie wychodzi', async () => {
    m.dok = { [adres(1)]: { zmiana: 'x', uwagi: [], sha: 'a' } }
    m.podlaczony = false
    await dopilnujOpisow(repo(pr(2)))
    expect(await czytajOpisy()).toEqual({})
    expect(m.model).not.toHaveBeenCalled()
  })
  it('po odmowie modelu nie męczy go następnym', async () => {
    m.model.mockRejectedValue(new Error('limit'))
    await dopilnujOpisow(repo(pr(1), pr(2)))
    expect(m.model).toHaveBeenCalledTimes(1)
  })
})
