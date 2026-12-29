import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('next/cache', () => ({ unstable_cache: (f: unknown) => f }))
import { czytajPomiary } from './dane'

afterEach(() => vi.unstubAllGlobals())
const odp = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status })

describe('czytajPomiary', () => {
  it('czyta awarie i ostatni przebieg, pomija PR-y', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => u.includes('raw.githubusercontent') ? odp({}, 404) : u.includes('/issues')
      ? odp([{ number: 4, title: 'Nie działa: adapciak', html_url: 'u', created_at: '2026-12-29T10:00:00Z', closed_at: null }, { number: 5, title: 'x', pull_request: {}, html_url: 'u', created_at: '2026-12-29T10:00:00Z', closed_at: null }])
      : odp({ workflow_runs: [{ updated_at: '2026-12-29T11:00:00Z' }] })))
    expect(await czytajPomiary(0)).toEqual({
      awarie: [{ projekt: 'adapciak', nr: 4, url: 'u', od: Date.parse('2026-12-29T10:00:00Z'), do: null }],
      sprawdzono: Date.parse('2026-12-29T11:00:00Z'),
      czasy: null,
    })
  })
  it('odmowa GitHuba to błąd, nie „brak awarii”', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => odp({ message: 'rate limit' }, 403)))
    await expect(czytajPomiary(0)).rejects.toThrow('403')
  })
})
