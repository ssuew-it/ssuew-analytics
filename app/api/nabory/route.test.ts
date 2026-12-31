import { beforeEach, describe, expect, it, vi } from 'vitest'

const { gasWrite, swieza, kto } = vi.hoisted(() => ({ gasWrite: vi.fn(), swieza: vi.fn(), kto: { rola: 'owner' } }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: async () => kto }))
vi.mock('@/lib/gas/client', () => ({ gasList: vi.fn(), gasListSwieza: swieza, gasWrite, odswiezAnalytics: vi.fn(), GasError: class extends Error { kod = 502 } }))
import { PATCH, POST } from './route'

const zada = (b: unknown) => ({ json: async () => b }) as never
const GALA = { funkcja: 'koordynator', projekt: 'Gala', rok: '2026/2027', terminy: '2027-01-10' }

beforeEach(() => {
  kto.rola = 'owner'
  gasWrite.mockReset().mockImplementation(async (_t, _o, w) => w)
  swieza.mockReset().mockResolvedValue([{ id: 'a', obszar: '', status: 'trwa', created_at: '', ...GALA }])
})

describe('/api/nabory', () => {
  it('nowy nabór trwa, a zbędny obszar i obce pola nie trafiają do arkusza', async () => {
    expect((await POST(zada({ ...GALA, obszar: 'HR', obce: 'x' }))).status).toBe(201)
    expect(gasWrite).toHaveBeenCalledWith('nabory', 'insert', [{ ...GALA, obszar: '', status: 'trwa' }])
  })
  it('przedłużenie dopisuje termin', async () => {
    expect((await PATCH(zada({ id: 'a', terminy: '2027-01-10, 2027-01-24' }))).status).toBe(200)
    expect(gasWrite).toHaveBeenCalledWith('nabory', 'update', [{ id: 'a', terminy: '2027-01-10, 2027-01-24' }])
  })
  it('złych danych nie zapisuje i mówi dlaczego', async () => {
    const zlyTermin = await PATCH(zada({ id: 'a', terminy: '2027-01-10, 2027-01-02' }))
    expect(zlyTermin.status).toBe(400)
    expect((await zlyTermin.json()).error).toContain('późniejszy')
    for (const b of [null, { ...GALA, projekt: '' }, { ...GALA, projekt: 5 }]) expect((await POST(zada(b))).status).toBe(400)
    expect((await PATCH(zada({ id: 'nie-ma', status: 'obsadzony' }))).status).toBe(404)
    expect((await PATCH(zada(null))).status).toBe(400)
    expect(gasWrite).not.toHaveBeenCalled()
  })
  it('zarząd bez prawa zapisu dostaje odmowę', async () => {
    kto.rola = 'board'
    expect((await POST(zada(GALA))).status).toBe(403)
    expect((await PATCH(zada({ id: 'a', status: 'obsadzony' }))).status).toBe(403)
  })
})
