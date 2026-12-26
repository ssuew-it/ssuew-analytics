import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ ktoPyta: vi.fn(), planer: vi.fn(), ksiega: vi.fn(), zadania: vi.fn(), sprawy: vi.fn() }))
vi.mock('@/lib/auth/guard', () => ({ ktoPyta: () => m.ktoPyta() }))
vi.mock('@/lib/asystent/dane', () => ({ pobierzPlaner: m.planer }))
vi.mock('@/lib/dziennik/dane', () => ({ czytajKsiege: m.ksiega }))
vi.mock('@/lib/orbita/dane', () => ({ czytajZadania: m.zadania }))
vi.mock('@/lib/skrzynka/dane', () => ({ listaSpraw: m.sprawy }))
import { GET } from './route'

beforeEach(() => {
  Object.values(m).forEach((f) => f.mockReset())
  m.planer.mockResolvedValue({ ok: true, wydarzenia: [{ tytul: 'Gala', dzien: 5, miesiac: 3, rok: 2027 }] })
  m.ksiega.mockResolvedValue({ wpisy: [{ tytul: 'Budżet', dzial: 'cykl' }] })
  m.zadania.mockResolvedValue([{ tytul: 'Zarządzenie', zamkniete: null }])
  m.sprawy.mockResolvedValue({ sprawy: [], nastepna: null })
})

describe('/api/paleta', () => {
  it('bez sesji 401', async () => {
    m.ktoPyta.mockResolvedValue(null)
    expect((await GET({} as never)).status).toBe(401)
  })
  it('zarząd dostaje tylko kalendarz, reszty nawet nie czytamy', async () => {
    m.ktoPyta.mockResolvedValue({ rola: 'board' })
    const d = await (await GET({} as never)).json()
    expect(d.wpisy).toEqual([{ tytul: 'Gala', opis: 'Sesja Operacyjna · 05.03.2027', link: '/planer?semestr=2026L&miesiac=2027-03' }])
    for (const f of [m.ksiega, m.zadania, m.sprawy]) expect(f).not.toHaveBeenCalled()
  })
  it('właściciel dostaje wszystko, a zepsuty moduł jest nazwany', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    m.ktoPyta.mockResolvedValue({ rola: 'owner' })
    m.sprawy.mockRejectedValue(new Error('x'))
    const d = await (await GET({} as never)).json()
    expect(d.wpisy.map((w: { tytul: string }) => w.tytul)).toEqual(['Gala', 'Zarządzenie', 'Budżet'])
    expect(d.zawiodly).toEqual(['Skrzynka'])
    log.mockRestore()
  })
})
