import { describe, it, expect, vi, beforeEach } from 'vitest'

const gasList = vi.fn()
const gasWrite = vi.fn()
vi.mock('@/lib/gas/client', () => ({
  gasList: (...a: unknown[]) => gasList(...a),
  gasWrite: (...a: unknown[]) => gasWrite(...a),
}))
vi.mock('@/lib/gas/config', () => ({ isConfigured: true }))
vi.mock('@/lib/auth/session', () => ({
  podpiszSesjeKodu: () => Promise.resolve('podpisany'),
  nowyIdentyfikatorUrzadzenia: () => 'nowe-urzadzenie',
}))

const DZIEN_S = 24 * 60 * 60

function zada(kod: string) {
  return {
    json: () => Promise.resolve({ kod }),
    cookies: { get: () => undefined },
    headers: { get: () => null },
  } as never
}

describe('POST /api/kod', () => {
  beforeEach(() => {
    gasList.mockResolvedValue([
      { id: 'k1', kod: '482913', etykieta: 'Ala', rola: 'board', urzadzenie: '', aktywny: true },
    ])
    gasWrite.mockResolvedValue([])
  })

  it('sesja kodu wygasa po 30 dniach', async () => {
    const { POST } = await import('@/app/api/kod/route')
    const res = await POST(zada('482913'))
    expect(res.status).toBe(200)
    expect(res.cookies.get('deck_kod')?.maxAge).toBe(30 * DZIEN_S)
  })

  it('znak urządzenia żyje dużo dłużej niż sesja', async () => {
    // Gdyby wygasał razem z sesją, kto nie wejdzie przez miesiąc, traci
    // przeglądarkę, a jego kod wygląda odtąd na przypisany do obcego sprzętu.
    const { POST } = await import('@/app/api/kod/route')
    const res = await POST(zada('482913'))
    expect(res.cookies.get('deck_device')?.maxAge).toBe(400 * DZIEN_S)
  })
})
