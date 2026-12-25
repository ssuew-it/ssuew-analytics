import { beforeEach, describe, it, expect, vi } from 'vitest'

const m = vi.hoisted(() => ({ urzadzenia: vi.fn(), usunUrzadzenie: vi.fn(), wyslij: vi.fn() }))
vi.mock('./dane', () => ({
  urzadzenia: m.urzadzenia, usunUrzadzenie: m.usunUrzadzenie,
  kluczePowiadomien: async () => ({ publiczny: 'pub', prywatny: 'pryw' }),
}))
vi.mock('@/lib/skrzynka/synchronizacja', () => ({ nasz: () => 'kontakt@samorzad.ue.wroc.pl' }))
vi.mock('web-push', () => ({ default: { sendNotification: (...a: unknown[]) => m.wyslij(...a) } }))

import { wyslijNaTelefony } from './telefon'

const T = { tytul: '1 sprawa na dziś', tresc: 'A', link: '/', ile: 1 }
const u = (id: string) => ({ id, nazwa: id, dodane: 1, subskrypcja: { endpoint: `https://push.test/${id}`, keys: { p256dh: 'p', auth: 'a' } } })

beforeEach(() => Object.values(m).forEach((f) => f.mockReset()))

describe('wyslijNaTelefony', () => {
  it('wypisane urządzenie usuwa, chwilowy błąd zostawia, reszta dostaje powiadomienie', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    m.urzadzenia.mockResolvedValue([u('ok'), u('wypisane'), u('awaria')])
    m.usunUrzadzenie.mockResolvedValue(undefined)
    m.wyslij.mockImplementation(async (s: { endpoint: string }) => {
      if (s.endpoint.endsWith('wypisane')) throw Object.assign(new Error(), { statusCode: 410 })
      if (s.endpoint.endsWith('awaria')) throw Object.assign(new Error(), { statusCode: 500 })
    })
    expect(await wyslijNaTelefony(T)).toEqual({ wyslane: 1, nieudane: 2 })
    expect(m.usunUrzadzenie.mock.calls).toEqual([['wypisane']])
    expect(JSON.parse(m.wyslij.mock.calls[0][1])).toEqual(T)
    log.mockRestore()
  })

  it('bez urządzeń nic nie robi', async () => {
    m.urzadzenia.mockResolvedValue([])
    expect(await wyslijNaTelefony(T)).toEqual({ wyslane: 0, nieudane: 0 })
  })
})
