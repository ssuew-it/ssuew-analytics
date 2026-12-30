import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ dok: {} as Record<string, unknown>, awarie: vi.fn(), ustawienia: vi.fn(), wyslij: vi.fn() }))
vi.mock('@/lib/firebase/admin', () => {
  const set = (_: unknown, d: object) => { m.dok = { ...m.dok, ...d } }
  const get = async () => ({ data: () => m.dok })
  return { zespolItRef: () => ({ set: async (d: object) => set(null, d), firestore: { runTransaction: (f: (t: unknown) => unknown) => f({ get, set }) } }) }
})
vi.mock('@/lib/status/dane', () => ({ czytajAwarie: m.awarie }))
vi.mock('@/lib/nadzis/dane', () => ({ czytajUstawieniaNaDzis: m.ustawienia }))
vi.mock('@/lib/nadzis/telefon', () => ({ wyslijNaTelefony: m.wyslij }))

import { sprawdzAlarm } from './alarmDane'

const T = 1_000_000_000_000
const awaria = { projekt: 'adapciak', nr: 7, url: 'u', od: T - 60_000, do: null }

beforeEach(() => {
  m.dok = { otwarte: [], ostatni: 6 }
  m.awarie.mockReset().mockResolvedValue([awaria])
  m.ustawienia.mockReset().mockResolvedValue({ mail: false, adres: '', alarm: true, pr: true })
  m.wyslij.mockReset().mockResolvedValue({ wyslane: 1, nieudane: 0 })
})

describe('sprawdzAlarm', () => {
  it('ta sama awaria idzie na telefon raz', async () => {
    expect(await sprawdzAlarm(T)).toBe('wyslane')
    expect(await sprawdzAlarm(T + 60_000)).toBe('cisza')
    expect(m.wyslij).toHaveBeenCalledTimes(1)
  })
  it('zbyt częste wołanie nie pyta GitHuba', async () => {
    await sprawdzAlarm(T)
    expect(await sprawdzAlarm(T + 1000)).toBe('za-czesto')
    expect(m.awarie).toHaveBeenCalledTimes(1)
  })
  it('gdy nic nie doszło, następny obieg próbuje ponownie', async () => {
    m.wyslij.mockResolvedValueOnce({ wyslane: 0, nieudane: 1 })
    expect(await sprawdzAlarm(T)).toBe('blad')
    expect(await sprawdzAlarm(T + 60_000)).toBe('wyslane')
  })
  it('wyłączony alarm milczy i po włączeniu nie nadrabia', async () => {
    m.ustawienia.mockResolvedValueOnce({ mail: false, adres: '', alarm: false, pr: true })
    expect(await sprawdzAlarm(T)).toBe('cisza')
    expect(await sprawdzAlarm(T + 60_000)).toBe('cisza')
    expect(m.wyslij).not.toHaveBeenCalled()
  })
})
