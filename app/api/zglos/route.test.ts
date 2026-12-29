import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const m = vi.hoisted(() => ({ proba: vi.fn(), dodaj: vi.fn() }))
vi.mock('@/lib/auth/limitProb', () => ({ policzProbe: m.proba }))
vi.mock('@/lib/it/zespolDane', () => ({ dodajZgloszenie: m.dodaj }))
import { POST } from './route'

const post = (b: unknown) => POST(new NextRequest('http://x/api/zglos', { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }))
const Z = { projekt: 'crmp-system', rodzaj: 'blad', opis: 'Nie da się zapisać sali', kontakt: '' }
beforeEach(() => {
  m.proba.mockReset().mockResolvedValue(true)
  m.dodaj.mockReset().mockResolvedValue(true)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('POST /api/zglos', () => {
  it('zapisuje poprawne, odrzuca złe i za długie', async () => {
    expect((await post(Z)).status).toBe(200)
    expect(m.dodaj).toHaveBeenCalledWith(Z, expect.any(Number))
    expect((await post('{zle')).status).toBe(400)
    expect((await post({ ...Z, opis: 'x' })).status).toBe(400)
    expect((await post({ ...Z, opis: 'x'.repeat(30_000) })).status).toBe(413)
    expect(m.dodaj).toHaveBeenCalledTimes(1)
  })
  it('bot i nadmiar niczego nie zapisują', async () => {
    expect((await post({ ...Z, strona_www: 'http://spam' })).status).toBe(200)
    m.proba.mockResolvedValueOnce(false)
    expect((await post(Z)).status).toBe(429)
    expect(m.dodaj).not.toHaveBeenCalled()
  })
  it('awaria bazy i pełna skrzynka mówią, gdzie napisać', async () => {
    m.dodaj.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(false)
    for (let i = 0; i < 2; i++) {
      const o = await post(Z)
      expect(o.status).toBe(503)
      expect((await o.json()).error).toContain('kontakt@')
    }
  })
})
