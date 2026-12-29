import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const m = vi.hoisted(() => ({ kto: vi.fn(), zapisz: vi.fn() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: m.kto }))
vi.mock('@/lib/it/karty', async (o) => ({ ...(await o<typeof import('@/lib/it/karty')>()), zapiszKarte: m.zapisz }))
vi.mock('@/lib/it/dane', () => ({ czytajRepozytoria: vi.fn() }))
vi.mock('@/lib/firebase/admin', () => ({ zespolItRef: vi.fn() }))
import { PUT } from './route'

const put = (b: unknown) => PUT(new NextRequest('http://x/api/it', { method: 'PUT', body: JSON.stringify(b) }))
const KARTA = { opiekun: 'Ola', zastepca: '', przeglad: null, linki: [] }
beforeEach(() => {
  m.kto.mockReset().mockResolvedValue({ rola: 'owner' })
  m.zapisz.mockReset()
})

describe('PUT /api/it', () => {
  it('zarząd i niezalogowany nie zapisują', async () => {
    m.kto.mockResolvedValueOnce(null)
    expect((await put({ repo: 'crmp', karta: KARTA })).status).toBe(401)
    m.kto.mockResolvedValueOnce({ rola: 'board' })
    expect((await put({ repo: 'crmp', karta: KARTA })).status).toBe(403)
    expect(m.zapisz).not.toHaveBeenCalled()
  })
  it('zapisuje poprawną kartę, odrzuca złą nazwę i datę', async () => {
    expect((await put({ repo: '.github', karta: KARTA })).status).toBe(200)
    expect(m.zapisz).toHaveBeenCalledWith('.github', KARTA)
    for (const b of [{ repo: 'a/b', karta: KARTA }, { repo: '__proto__', karta: KARTA }, { repo: 'crmp', karta: { przeglad: 'x' } }, null]) expect((await put(b)).status).toBe(400)
    expect(m.zapisz).toHaveBeenCalledTimes(1)
  })
})
