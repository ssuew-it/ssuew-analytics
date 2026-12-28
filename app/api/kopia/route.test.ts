import { beforeEach, expect, it, vi } from 'vitest'
import { NextResponse } from 'next/server'

const m = vi.hoisted(() => ({ straz: vi.fn(), zrob: vi.fn(), tydzien: vi.fn(), zbierz: vi.fn() }))
vi.mock('@/lib/asystent/tylkoWlasciciel', () => ({ tylkoWlasciciel: m.straz }))
vi.mock('@/lib/firebase/admin', () => ({ bazaAdmin: () => ({}) }))
vi.mock('@/lib/kopia/kopia', () => ({
  czytajStanKopii: async () => ({ kiedy: 1, link: null, blad: null }), nazwaKopii: () => 'deck.json', zrobKopieCalosci: m.zrob, kopiaTygodniowa: m.tydzien,
}))
vi.mock('@/lib/kopia/zbierz', () => ({ zbierzKopie: m.zbierz }))
import { GET, POST } from './route'
import { GET as cron } from './cron/route'

const z = (q = '', naglowki: Record<string, string> = {}) => ({ nextUrl: new URL(`https://x.pl/api/kopia${q}`), headers: new Headers(naglowki) }) as never
beforeEach(() => {
  Object.values(m).forEach((f) => f.mockReset())
  m.straz.mockResolvedValue({ odmowa: null })
  m.zbierz.mockResolvedValue({ format: 1 })
  vi.stubEnv('CRON_SECRET', 's')
})

it('zarząd nie zobaczy stanu, nie pobierze pliku i nie zrobi kopii', async () => {
  m.straz.mockImplementation(async () => ({ odmowa: NextResponse.json({}, { status: 403 }) }))
  expect((await GET(z())).status).toBe(403)
  expect((await GET(z('?plik=1'))).status).toBe(403)
  expect((await POST(z())).status).toBe(403)
  expect(m.zbierz).not.toHaveBeenCalled()
  expect(m.zrob).not.toHaveBeenCalled()
})

it('właściciel: stan, plik i błąd kopii z wyjaśnieniem', async () => {
  expect(await (await GET(z())).json()).toMatchObject({ kiedy: 1 })
  expect((await GET(z('?plik=1'))).headers.get('content-disposition')).toContain('deck.json')
  m.zrob.mockResolvedValue({ kiedy: 1, link: null, blad: 'Połącz Dysk' })
  const r = await POST(z())
  expect([r.status, await r.json()]).toEqual([409, { error: 'Połącz Dysk' }])
})

it('zadanie dzienne tylko z sekretem; nieudana kopia to 500', async () => {
  expect((await cron(z())).status).toBe(401)
  expect(m.tydzien).not.toHaveBeenCalled()
  m.tydzien.mockResolvedValueOnce('jeszcze-nie').mockResolvedValueOnce({ kiedy: 1, link: null, blad: 'x' })
  expect((await cron(z('', { authorization: 'Bearer s' }))).status).toBe(200)
  expect((await cron(z('', { authorization: 'Bearer s' }))).status).toBe(500)
})
