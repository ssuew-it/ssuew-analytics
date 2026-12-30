import { beforeEach, describe, expect, it, vi } from 'vitest'
import { POST, PUT } from '@/app/api/asystent/porownanie/route'

const m = vi.hoisted(() => ({ ktoPyta: vi.fn(), ulozOdprawe: vi.fn(), set: vi.fn() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: m.ktoPyta }))
vi.mock('@/lib/asystent/obraz', () => ({ obrazTeraz: async () => ({ meta: {} }) }))
vi.mock('@/lib/asystent/dane', () => ({ ulozOdprawe: m.ulozOdprawe }))
vi.mock('@/lib/firebase/admin', () => ({ ustawieniaAsystentaRef: () => ({ set: m.set }) }))
const zadanie = (body: unknown) => ({ json: async () => body }) as never

describe('/api/asystent/porownanie', () => {
  beforeEach(() => {
    m.ktoPyta.mockReset().mockResolvedValue({ uid: 'u', email: 'ja', rola: 'owner' })
    m.ulozOdprawe.mockReset().mockResolvedValue({ odprawa: {}, model: 'x' })
    m.set.mockReset()
  })

  it('zarząd nie uruchomi próby ani nie zmieni modelu', async () => {
    m.ktoPyta.mockResolvedValue({ uid: 'kod:1', email: 'Jula', rola: 'board' })
    expect((await POST(zadanie({ wariant: 'mocny' }))).status).toBe(403)
    expect((await PUT(zadanie({ wariant: 'mocny' }))).status).toBe(403)
    expect(m.ulozOdprawe).not.toHaveBeenCalled()
    expect(m.set).not.toHaveBeenCalled()
  })

  it('próba pyta tylko wskazany model i niczego nie zapisuje', async () => {
    expect((await POST(zadanie({ wariant: 'mocny' }))).status).toBe(200)
    expect(m.ulozOdprawe).toHaveBeenCalledWith({ meta: {} }, 'mocny', true)
    expect(m.set).not.toHaveBeenCalled()
  })

  it('wybór zapisuje tylko znany wariant', async () => {
    expect((await PUT(zadanie({ wariant: 'inny' }))).status).toBe(400)
    await PUT(zadanie({ wariant: 'mocny' }))
    expect(m.set).toHaveBeenCalledWith({ odprawa: 'mocny' }, { merge: true })
  })
})
