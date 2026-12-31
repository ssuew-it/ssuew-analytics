import { describe, it, expect, vi, beforeEach } from 'vitest'

const gasWrite = vi.fn()
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: async () => ({ uid: 'u', email: 'a@b.c', rola: 'owner' }) }))
vi.mock('@/lib/gas/client', () => ({
  gasList: vi.fn(), gasWrite: (...a: unknown[]) => gasWrite(...a), odswiezAnalytics: vi.fn(), GasError: class extends Error {},
}))
import { POST } from './route'

const zada = (b: unknown) => ({ json: async () => b }) as never
const W = { kategoria: 'SKS', nazwa: 'Maj', okres: '2026/2027', wartosc: 7 }

describe('POST /api/kpi', () => {
  beforeEach(() => gasWrite.mockReset().mockResolvedValue([W]))

  it('niepełny wiersz odrzuca całą paczkę - ciche pominięcie wyglądałoby na zapis', async () => {
    // NaN z pustego pola zamienia się w JSON-ie na null.
    const res = await POST(zada([W, { ...W, nazwa: 'Czerwiec', wartosc: null }]))
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('Czerwiec')
    expect(gasWrite).not.toHaveBeenCalled()
  })

  it('rok zapisany skrótem trafia do tej samej serii co pełny', async () => {
    await POST(zada({ ...W, okres: '27/28' }))
    expect(gasWrite.mock.calls[0][2][0].okres).toBe('2027/2028')
  })

  it('komplet zapisuje', async () => {
    expect((await POST(zada([W, W]))).status).toBe(201)
    expect(gasWrite.mock.calls[0][2]).toHaveLength(2)
  })
})
