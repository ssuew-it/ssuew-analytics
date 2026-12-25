import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const swieza = vi.fn()
const gasWrite = vi.fn()
const odswiezKody = vi.fn()
const policzProbe = vi.fn()
const oddajProbe = vi.fn()
const wTle: Promise<unknown>[] = []
vi.mock('next/server', async (oryginal) => ({
  ...(await oryginal<typeof import('next/server')>()),
  after: (f: () => Promise<unknown>) => { wTle.push(f()) },
}))
vi.mock('@/lib/gas/client', () => ({
  gasListSwieza: (...a: unknown[]) => swieza(...a),
  gasWrite: (...a: unknown[]) => gasWrite(...a),
  odswiezKody: () => odswiezKody(),
}))
vi.mock('@/lib/gas/config', () => ({ isConfigured: true }))
vi.mock('@/lib/auth/limitProb', () => ({
  policzProbe: (...a: unknown[]) => policzProbe(...a),
  oddajProbe: (...a: unknown[]) => oddajProbe(...a),
}))
vi.mock('@/lib/auth/session', () => ({
  podpiszSesjeKodu: () => Promise.resolve('podpisany'),
  nowyIdentyfikatorUrzadzenia: () => 'nowe-urzadzenie',
}))

import { POST } from '@/app/api/kod/route'

const DZIEN_S = 24 * 60 * 60
const kod = (w: object = {}) => ({
  id: 'k1', kod: '111222', etykieta: 'Ala', rola: 'board', urzadzenie: '', aktywny: true, ...w,
})

function zada(wpisany: string, urzadzenie?: string) {
  return {
    json: () => Promise.resolve({ kod: wpisany }),
    cookies: { get: () => (urzadzenie ? { value: urzadzenie } : undefined) },
    headers: { get: () => '1.2.3.4' },
  } as never
}

describe('POST /api/kod', () => {
  let log: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    wTle.length = 0
    swieza.mockReset().mockResolvedValue([kod()])
    gasWrite.mockReset().mockResolvedValue([])
    odswiezKody.mockReset()
    policzProbe.mockReset().mockResolvedValue(true)
    oddajProbe.mockReset().mockResolvedValue(undefined)
    log = vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => log.mockRestore())

  it('sesja kodu wygasa po 30 dniach', async () => {
    const res = await POST(zada('111222'))
    expect(res.status).toBe(200)
    expect(res.cookies.get('deck_kod')?.maxAge).toBe(30 * DZIEN_S)
  })

  it('znak urządzenia żyje dużo dłużej niż sesja', async () => {
    // Gdyby wygasał razem z sesją, kto nie wejdzie przez miesiąc, traci
    // przeglądarkę, a jego kod wygląda odtąd na przypisany do obcego sprzętu.
    const res = await POST(zada('111222'))
    expect(res.cookies.get('deck_device')?.maxAge).toBe(400 * DZIEN_S)
  })

  it('po związaniu urządzenia unieważnia listę kodów i oddaje próbę', async () => {
    await POST(zada('111222'))
    expect(gasWrite.mock.calls[0][2][0]).toMatchObject({ id: 'k1', urzadzenie: 'nowe-urzadzenie', ip_pierwszy: '1.2.3.4' })
    expect(odswiezKody).toHaveBeenCalled()
    expect(oddajProbe).toHaveBeenCalled()
  })

  it('nie wpuszcza przy pierwszym użyciu, gdy nie udało się związać urządzenia', async () => {
    // Wpuszczenie bez zapisu zostawiłoby kod wolny dla każdego następnego.
    gasWrite.mockRejectedValue(new Error('zajety'))
    const res = await POST(zada('111222'))
    expect(res.status).toBe(503)
    expect((await res.json()).error).toMatch(/spróbuj/i)
    expect(res.cookies.get('deck_kod')).toBeUndefined()
    // Zapis mógł dojść mimo błędu - znak urządzenia pozwala wejść drugi raz.
    expect(res.cookies.get('deck_device')?.value).toBe('nowe-urzadzenie')
  })

  it('przy kolejnym wejściu nieudany zapis daty nie zamyka drzwi', async () => {
    swieza.mockResolvedValue([kod({ urzadzenie: 'moje' })])
    gasWrite.mockRejectedValue(new Error('zajety'))
    const res = await POST(zada('111222', 'moje'))
    expect(res.status).toBe(200)
    await Promise.all(wTle)
  })

  it('awaria arkusza daje czytelny komunikat zamiast gołego 500', async () => {
    swieza.mockRejectedValue(new Error('504'))
    const res = await POST(zada('111222'))
    expect(res.status).toBe(503)
    expect((await res.json()).error).toBeTruthy()
    // To nie wina wpisującego - próba wraca.
    expect(oddajProbe).toHaveBeenCalled()
  })

  it('po przekroczeniu limitu odmawia bez pytania arkusza', async () => {
    policzProbe.mockResolvedValue(false)
    const res = await POST(zada('111222'))
    expect(res.status).toBe(429)
    expect(swieza).not.toHaveBeenCalled()
  })

  it('zły kod zużywa próbę', async () => {
    const res = await POST(zada('999999'))
    expect(res.status).toBe(401)
    expect(oddajProbe).not.toHaveBeenCalled()
  })
})
