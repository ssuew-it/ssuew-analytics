import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ wlasciciel: vi.fn(), zapisz: vi.fn(), usun: vi.fn() }))
vi.mock('@/lib/asystent/tylkoWlasciciel', () => ({ tylkoWlasciciel: m.wlasciciel }))
vi.mock('@/lib/it/zespolDane', () => ({ zapiszZadanie: m.zapisz, usunZadanie: m.usun }))
import { DELETE, PUT } from './route'

const ID = '0b8f4c1e-1111-4222-8333-444455556666'
const put = (b: unknown) => PUT(new NextRequest('http://x/api/it/zadania', { method: 'PUT', body: JSON.stringify(b) }))
beforeEach(() => { m.wlasciciel.mockReset().mockResolvedValue({}); m.zapisz.mockReset().mockResolvedValue(true); m.usun.mockReset() })

describe('/api/it/zadania', () => {
  it('bez uprawnień niczego nie zapisuje', async () => {
    m.wlasciciel.mockResolvedValue({ odmowa: new Response(null, { status: 403 }) })
    expect((await put({ tytul: 'a' })).status).toBe(403)
    expect((await DELETE(new NextRequest(`http://x/api/it/zadania?id=${ID}`))).status).toBe(403)
    expect(m.zapisz).not.toHaveBeenCalled()
    expect(m.usun).not.toHaveBeenCalled()
  })
  it('nowe dostaje id, złe id i pełna tablica są odrzucane', async () => {
    expect((await put({ tytul: 'a' })).status).toBe(200)
    expect(m.zapisz.mock.calls[0][0]).toMatchObject({ tytul: 'a', id: expect.stringMatching(/^[0-9a-f-]{36}$/) })
    expect((await put({ tytul: 'a', id: '__x__' })).status).toBe(400)
    m.zapisz.mockResolvedValue(false)
    expect((await put({ tytul: 'a' })).status).toBe(409)
  })
})
