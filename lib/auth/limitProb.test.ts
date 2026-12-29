import { describe, it, expect, vi, beforeEach } from 'vitest'

/** Dokument Firestore w pamięci - tyle, ile potrzebuje transakcja licznika. */
const dokumenty = vi.hoisted(() => new Map<string, Record<string, unknown>>())
const awaria = vi.hoisted(() => ({ wlaczona: false }))
vi.mock('@/lib/firebase/admin', () => ({
  bazaAdmin: () => ({
    runTransaction: async (f: (t: unknown) => unknown) => {
      if (awaria.wlaczona) throw new Error('Brak FIREBASE_SERVICE_ACCOUNT')
      return f({
        get: async (r: { id: string }) => ({ data: () => dokumenty.get(r.id) }),
        set: (r: { id: string }, d: Record<string, unknown>) => dokumenty.set(r.id, d),
      })
    },
  }),
  probyKoduRef: (id: string) => ({ id }),
}))

import { LIMIT_PROB, OKNO_MS, oddajProbe, policzProbe } from './limitProb'

describe('limit prób kodu', () => {
  beforeEach(() => {
    dokumenty.clear()
    awaria.wlaczona = false
    vi.stubEnv('DECK_SESSION_SECRET', 's'.repeat(32))
  })

  it('zatrzymuje po limicie, a po oknie znów wpuszcza', async () => {
    for (let i = 0; i < LIMIT_PROB; i++) expect(await policzProbe('1.2.3.4', 1000)).toBe(true)
    expect(await policzProbe('1.2.3.4', 1000)).toBe(false)
    expect(await policzProbe('5.6.7.8', 1000)).toBe(true)
    expect(await policzProbe('1.2.3.4', 1000 + OKNO_MS)).toBe(true)
  })

  it('zgłoszenia mają osobny licznik i limit', async () => {
    const z = { limit: 1, rodzaj: 'zglos' }
    expect(await policzProbe('1.2.3.4', 1000, z)).toBe(true)
    expect(await policzProbe('1.2.3.4', 1000, z)).toBe(false)
    expect(await policzProbe('1.2.3.4', 1000)).toBe(true)
  })

  it('udane wejście oddaje próbę - wspólna sieć zarządu nie blokuje sama siebie', async () => {
    for (let i = 0; i < LIMIT_PROB * 2; i++) {
      expect(await policzProbe('1.2.3.4', 1000)).toBe(true)
      await oddajProbe('1.2.3.4', 1000)
    }
  })

  it('nie zapisuje adresu IP wprost', async () => {
    await policzProbe('1.2.3.4', 1000)
    expect(JSON.stringify([...dokumenty])).not.toContain('1.2.3.4')
  })

  it('bez Firestore przepuszcza, zamiast zamykać wszystkim drzwi', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    awaria.wlaczona = true
    expect(await policzProbe('1.2.3.4', 1000)).toBe(true)
    await oddajProbe('1.2.3.4', 1000)
    log.mockRestore()
  })
})
