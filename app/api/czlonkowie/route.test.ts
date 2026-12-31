import { beforeEach, describe, expect, it, vi } from 'vitest'

const { gasWrite, odswiez, kto } = vi.hoisted(() => ({ gasWrite: vi.fn(), odswiez: vi.fn(), kto: { rola: 'owner' } }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: async () => kto }))
vi.mock('@/lib/gas/config', () => ({ isConfigured: true }))
vi.mock('@/lib/gas/client', () => ({ gasList: vi.fn(), gasWrite, odswiezAnalytics: odswiez, GasError: class extends Error { kod = 502 } }))
import { PATCH } from './route'

const zada = (b: unknown) => ({ json: async () => b }) as never
const osoby = (ile: number) => Array.from({ length: ile }, (_, i) => ({ id: `${i}`, aktywnosc: [1], obce: 'x' }))

describe('PATCH /api/czlonkowie', () => {
  beforeEach(() => { kto.rola = 'owner'; odswiez.mockReset(); gasWrite.mockReset().mockImplementation(async (_t, _o, w) => w) })

  it('listę zmian zapisuje partiami, bo skrypt ma mało czasu na odpowiedź', async () => {
    const res = await PATCH(zada(osoby(45)))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ zapisane: 45 })
    expect(gasWrite.mock.calls.map((c) => c[2].length)).toEqual([20, 20, 5])
    expect(gasWrite.mock.calls[0][2][0]).toEqual({ id: '0', aktywnosc: [1] })
  })

  it('przy awarii w połowie mówi, ile już zapisano, i odświeża dane', async () => {
    gasWrite.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('arkusz zajęty'))
    const res = await PATCH(zada(osoby(45)))
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe('Zapisano 20 z 45 osób. arkusz zajęty')
    expect(odswiez).toHaveBeenCalled()
  })

  it('lista bez id, pusta albo za długa - nic nie zapisuje', async () => {
    for (const x of [[], [{ aktywnosc: [1] }], osoby(401)]) expect((await PATCH(zada(x))).status).toBe(400)
    expect(gasWrite).not.toHaveBeenCalled()
  })

  it('zarząd bez prawa zapisu dostaje odmowę', async () => {
    kto.rola = 'board'
    expect((await PATCH(zada(osoby(1)))).status).toBe(403)
  })

  it('pojedyncza zmiana działa jak dotąd', async () => {
    expect(await (await PATCH(zada({ id: 'a', status: 'alumn' }))).json()).toEqual({ id: 'a', status: 'alumn' })
  })
})
