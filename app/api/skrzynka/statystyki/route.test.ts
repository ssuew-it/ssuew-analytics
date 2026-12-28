import { beforeEach, expect, it, vi } from 'vitest'

const { ktoPyta, sprawyDoLiczb } = vi.hoisted(() => ({ ktoPyta: vi.fn(), sprawyDoLiczb: vi.fn() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: (...a: unknown[]) => ktoPyta(...a) }))
vi.mock('@/lib/skrzynka/dane', () => ({ sprawyDoLiczb: (...a: unknown[]) => sprawyDoLiczb(...a) }))
import { GET } from './route'

const zadanie = (q = '') => ({ nextUrl: new URL(`https://x.pl/api/skrzynka/statystyki${q}`) }) as never
beforeEach(() => {
  sprawyDoLiczb.mockReset().mockResolvedValue([
    { status: 'w-toku', kategoria: 'studenci', oczekujeOd: null, przypisana: 'Anna', poczatek: Date.now() - 86_400_000, pierwszaOdpowiedz: null },
  ])
})

it('bez sesji 401 i nic nie czyta', async () => {
  ktoPyta.mockResolvedValue(null)
  expect((await GET(zadanie())).status).toBe(401)
  expect(sprawyDoLiczb).not.toHaveBeenCalled()
})

it('zarząd dostaje arkusz bez osób; zły okres to 90 dni', async () => {
  ktoPyta.mockResolvedValue({ uid: 'kod:1', rola: 'board' })
  const r = await GET(zadanie('?dni=7000'))
  expect(r.headers.get('content-disposition')).toContain('skrzynka-90-dni.csv')
  const tekst = await r.text()
  expect(tekst).toContain('studenci;1;0')
  expect(tekst).not.toContain('Anna')
})
